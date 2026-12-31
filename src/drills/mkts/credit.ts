/** Credit: the ratios a lender looks at, how far a company is from breaking a promise, a bad year, how much it could borrow, ratings, who gains from what, what falls due, and whether you would lend. */
import { debtCapacity, ratiosOf, testCovenants } from '~/finance/credit/ratios';
import { companyName, drill, facts, fact, list, pct, roundTo, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, fine, maker, mx, usd, whole, type Card } from './_kit';

/** Debt over EBITDA today, and the most the loan allows. The answer is a round percentage. */
const OWES: [now: number, most: number][] = [[4, 5], [3, 4], [4.5, 5], [3, 5], [4.5, 6], [3, 6], [4.8, 6], [3.5, 5], [5.4, 6], [3.6, 4], [3.2, 4], [2, 4], [2.4, 4], [2.8, 4], [3.4, 4], [4.2, 6], [2.1, 3], [2.7, 3], [1.5, 3], [5.6, 7], [6.3, 7], [3.6, 4.5], [2.7, 4.5]];
/** How often EBITDA covers the interest today, and the least the loan allows. */
const COVERS: [now: number, least: number][] = [[4, 3], [5, 4], [2.5, 2], [4, 2], [3, 2.4], [5, 3], [2.5, 1.5], [2, 1.5], [6, 3], [3, 1.5], [5, 2], [10, 3]];

/** The rating scale, from safe to risky, as S&P and Fitch write it and as Moody’s does. The first ten are investment grade. */
const SCALE: [sp: string, moodys: string][] = [['AAA', 'Aaa'], ['AA+', 'Aa1'], ['AA', 'Aa2'], ['AA-', 'Aa3'], ['A+', 'A1'], ['A', 'A2'], ['A-', 'A3'], ['BBB+', 'Baa1'], ['BBB', 'Baa2'], ['BBB-', 'Baa3'], ['BB+', 'Ba1'], ['BB', 'Ba2'], ['BB-', 'Ba3'], ['B+', 'B1'], ['B', 'B2'], ['B-', 'B3'], ['CCC+', 'Caa1'], ['CCC', 'Caa2'], ['CCC-', 'Caa3']];
const LAST_SAFE = 9;
/** The same step on the other scale, and which side of the line it is on. */
function placeOf(at: number, moodys: boolean): string {
  const same = moodys ? `S&P and Fitch write ${SCALE[at][0]} for this` : `Moody’s writes ${SCALE[at][1]} for this`;
  return `${same}. ${at < LAST_SAFE ? 'It is above the line.' : at === LAST_SAFE ? 'It is the last step above the line.' : at === LAST_SAFE + 1 ? 'It is the first step below the line.' : 'It is below the line.'}`;
}
const written = (at: number, moodys: boolean, rng: Rng): string => (moodys ? `${SCALE[at][1]} from Moody’s` : `${SCALE[at][0]} from ${rng.pick(['S&P', 'Fitch'])}`);

/** What a company does, and who is better off: the people it owes, the people who own it, or both. */
const SIDES: Card[] = [
  ['It sells new shares and repays half of its loan with the money', 'lenders', 'Less debt rests on the same earnings, and the old owners now share those earnings with new ones.'],
  ['It promises its lenders that it will not borrow any more', 'lenders', 'Nobody can crowd in next to them. The owners give up a choice.'],
  ['It fixes the price of its oil for three years and gives up the gain if oil goes up', 'lenders', 'Lenders get the same interest at any oil price, so all they want is a steady income. The owners give up the good years.'],
  ['It stops paying dividends until its debt is down to three times EBITDA', 'lenders', 'The cash goes to them first, and the owners wait.'],
  ['Its owners put in $30m so that it can keep its promise to the bank', 'lenders', 'Somebody else’s money now takes the first loss. The owners paid $30m to keep what they already had.'],
  ['It borrows $80m more and pays it out to its owners', 'owners', 'The owners have cash in hand, and the lenders have the same company with more debt on it.'],
  ['It puts all of its cash into one new drug, which will fail or make a fortune', 'owners', 'If it works, lenders still get only their interest. If it fails, they lose together with the owners.'],
  ['It moves its best brand into a new company that its lenders have no claim on', 'owners', 'The lenders counted on that brand if things went wrong. The owners can now borrow against it again.'],
  ['It gets three more years to repay an old loan, at the same low rate', 'owners', 'The lender waits longer for the same money, and the owners keep a cheap loan.'],
  ['It takes on twice as much risk with every contract, for a chance at a higher profit', 'owners', 'The gain on top belongs to the owners. A lender only sees a higher chance of not being paid.'],
  ['It wins a contract with a large customer for the next five years', 'both', 'Steadier and higher earnings make the loan safer and the shares worth more.'],
  ['It cuts its costs by a tenth and loses no customers', 'both', 'More is left for interest, and more is left after it.'],
  ['A much larger company buys it at a high price and repays all of its debt', 'both', 'The lenders have their money back early, and the owners are paid well.'],
  ['It sells an old warehouse that it does not need, for more than anybody expected, and repays a loan', 'both', 'The debt falls, and the business earns as much as before.'],
  ['A new law takes away a tax that it has always paid', 'both', 'There is more cash for the interest and more for the owners.'],
];

export const drills: Drill[] = [
  drill('mkts.credit/ratios', 'How much debt is that?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => { const ebitda = r.step(20, 120, 5), debt = roundTo(ebitda * r.step(2, 6.5, 0.5), 1); return { ebitda, debt, bank: r.step(10, 400, 10), interest: r.int(4, 60), capex: r.int(3, 50) }; },
        (v) => whole(v.debt, (v.ebitda / v.interest) * 10, ((v.ebitda - v.capex) / v.interest) * 10) && v.bank < 0.8 * v.debt && v.bank > 0.35 * v.debt && v.interest / v.debt >= 0.06 && v.interest / v.debt <= 0.11 && v.capex > 0.1 * v.ebitda && v.capex < 0.5 * v.ebitda && v.ebitda - v.capex > v.interest);
      const r = ratiosOf({ ebitda: v.ebitda, debt: v.debt, senior: v.bank, interest: v.interest, capex: v.capex }), bonds = v.debt - v.bank;
      return {
        kind: 'number', prompt: `${name} earned ${usd(v.ebitda)} of EBITDA last year. It owes ${usd(v.bank)} to banks and ${usd(bonds)} to people who own its bonds, and it paid ${usd(v.interest)} of interest. It has to spend ${usd(v.capex)} a year on equipment. How much debt is that, and how well are the earnings able to carry it?`,
        fields: [
          blank('lev', 'Debt to EBITDA', r.leverage!, 'x', { decimals: 1, traps: [trap(r.senior!, 'The bonds are debt as well.'), trap(v.ebitda / v.debt, 'That is upside down. Divide the debt by EBITDA.')] }),
          blank('cov', 'EBITDA to interest', r.coverage!, 'x', { decimals: 1, traps: [trap(v.interest / v.ebitda, 'That is upside down. Ask how many times EBITDA could pay the interest.')] }),
          blank('after', 'The same after equipment', r.afterCapex!, 'x', { decimals: 1, traps: [trap(v.ebitda / (v.interest + v.capex), 'Take the equipment off EBITDA first. Then divide by the interest alone.'), trap(r.coverage!, `Take off the ${usd(v.capex)} for equipment before you divide.`)] }),
        ],
        hints: ['The first ratio asks how large the debt is. The other two ask whether the interest gets paid.', `All of the debt is ${usd(v.debt)}. After equipment, ${usd(v.ebitda - v.capex)} of EBITDA is left for the interest.`],
        solution: solution(`${mx(r.leverage!)} EBITDA. The interest is covered ${mx(r.coverage!)}, and ${mx(r.afterCapex!)} after equipment.`, [
          step('Count everything the company borrowed.', `${usd(v.bank)} + ${usd(bonds)} = ${usd(v.debt)}`), step('Compare it with a year of EBITDA.', `${usd(v.debt)} // ${usd(v.ebitda)} = ${mx(r.leverage!)}`), step('How many times EBITDA pays the interest.', `${usd(v.ebitda)} // ${usd(v.interest)} = ${mx(r.coverage!)}`),
          step('Worn equipment has to be replaced, and that money cannot pay interest as well.', `(${usd(v.ebitda)} - ${usd(v.capex)}) // ${usd(v.interest)} = ${mx(r.afterCapex!)}`),
        ], 'Debt to EBITDA says how much. EBITDA to interest says whether it can be paid.', `It owes ${usd(v.debt)}, which is ${mx(r.leverage!)} EBITDA. EBITDA covers the interest ${mx(r.coverage!)}. I look harder at the number after equipment, ${mx(r.afterCapex!)}, because machines wear out, and what a new one costs cannot pay interest.`),
        seconds: 70,
      };
    }
    const v = draw(rng, (r) => { const ebit = r.step(20, 90, 2), da = r.step(8, 40, 2), ebitda = ebit + da, cash = r.step(5, 60, 5), net = ebitda * r.step(1.5, 5, 0.5), debt = net + cash, soon = r.step(10, 60, 5); return { ebit, da, ebitda, cash, net, debt, soon, long: debt - soon, interest: r.int(5, 40), capex: r.int(5, 40), owed: r.step(10, 60, 2) }; },
      (v) => whole(v.net, v.long, ((v.ebitda - v.capex) / v.interest) * 10) && v.soon < 0.3 * v.debt && v.cash < 0.35 * v.debt && v.interest / v.debt >= 0.055 && v.interest / v.debt <= 0.105 && v.capex >= 0.6 * v.da && v.capex <= 1.5 * v.da && (v.ebitda - v.capex) / v.interest >= 1.2 && v.owed !== v.cash && v.owed !== v.soon);
    const r = ratiosOf({ ebitda: v.ebitda, debt: v.debt, cash: v.cash, interest: v.interest, capex: v.capex });
    return {
      kind: 'number', prompt: `These lines come from the statements of ${name}. Your boss wants net debt to EBITDA, and how well the interest is covered after spending on equipment.`,
      show: [facts([
        fact('Operating profit', v.ebit, 'usdm'), fact('Depreciation and amortization', v.da, 'usdm'), fact('Interest paid', v.interest, 'usdm'), fact('Spending on equipment', v.capex, 'usdm'),
        fact('Cash', v.cash, 'usdm'), fact('Accounts payable', v.owed, 'usdm'), fact('Debt due within a year', v.soon, 'usdm'), fact('Long-term debt', v.long, 'usdm'),
      ])],
      fields: [
        blank('ebitda', 'EBITDA', v.ebitda, 'usdm', { traps: [trap(v.ebit, 'That is after depreciation and amortization. Add them back.'), trap(v.ebit - v.da, 'Add depreciation and amortization back. It was taken off already.')] }),
        blank('net', 'Net debt', v.net, 'usdm', { traps: [trap(v.long - v.cash, 'Debt that is due within a year is debt as well.'), trap(v.debt, 'That is all of the debt. Take off the cash.'), trap(v.net + v.owed, 'Accounts payable is owed to suppliers. It carries no interest, so it does not count here.'), trap(v.long, 'Add what is due within a year, and take off the cash.')] }),
        blank('lev', 'Net debt to EBITDA', r.net!, 'x', { decimals: 1, traps: [trap(v.net / v.ebit, 'That uses operating profit. Use EBITDA.'), trap(v.debt / v.ebitda, 'Take off the cash first.')] }),
        blank('after', 'Interest covered, after equipment', r.afterCapex!, 'x', { decimals: 1, traps: [trap(v.ebit / v.interest, 'That starts from operating profit. Start from EBITDA and take off the equipment.'), trap(r.coverage!, 'Take off the spending on equipment first.')] }),
      ],
      hints: ['EBITDA is not on the page. Build it from operating profit.', `Both kinds of debt together are ${usd(v.debt)}, and the company could repay ${usd(v.cash)} of it tomorrow.`],
      solution: solution(`Net debt is ${mx(r.net!)} EBITDA, and the interest is covered ${mx(r.afterCapex!)} after equipment.`, [
        step('EBITDA is operating profit before depreciation and amortization.', `${usd(v.ebit)} + ${usd(v.da)} = ${usd(v.ebitda)}`), step('All the debt, less the cash.', `${usd(v.soon)} + ${usd(v.long)} - ${usd(v.cash)} = ${usd(v.net)}`),
        step('Compared with EBITDA.', `${usd(v.net)} // ${usd(v.ebitda)} = ${mx(r.net!)}`), step('What is left for the interest after equipment.', `(${usd(v.ebitda)} - ${usd(v.capex)}) // ${usd(v.interest)} = ${mx(r.afterCapex!)}`),
        step(`The ${usd(v.owed)} of accounts payable stays out. It carries no interest and is part of running the business.`),
      ], 'Debt is what carries interest, whenever it falls due. What a company owes its suppliers is not in it.', `EBITDA is ${usd(v.ebitda)}. Net debt is ${usd(v.net)}, once I count the part that is due this year, so it owes ${mx(r.net!)} EBITDA. After equipment the interest is covered ${mx(r.afterCapex!)}. Next I would ask how it plans to repay the ${usd(v.soon)} that is due within a year.`),
      seconds: 120,
    };
  }),

  drill('mkts.credit/room', 'How close to the limit?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const owes = rng.some(OWES, 5), covers = rng.some(COVERS, 3);
      const items = [
        ...owes.map(([now, most]) => ({ ask: `Debt is ${mx(now)} EBITDA, and at most ${mx(most)} is allowed`, answer: roundTo(1 - now / most, 6), how: `The limit is reached when EBITDA is down to ${pct(now / most)} of today’s.`, math: `1 - ${now} // ${most} = ${pct(1 - now / most)}` })),
        ...covers.map(([now, least]) => ({ ask: `Interest is covered ${mx(now)}, and at least ${mx(least)} is asked for`, answer: roundTo(1 - least / now, 6), how: `The limit is reached when EBITDA is down to ${pct(least / now)} of today’s.`, math: `1 - ${least} // ${now} = ${pct(1 - least / now)}` })),
      ];
      return {
        kind: 'rapid', prompt: `The bank of ${name} tests every loan it has made once a quarter. Here are eight of them. How far can EBITDA fall before the promise is broken?`,
        items: items.map(({ ask: q, answer }) => ({ ask: q, answer, unit: 'pct' as const })),
        hints: ['Give the company $100 of EBITDA. How low can it go before the ratio is at the limit?', 'With debt, divide today’s ratio by the limit. With interest, divide the limit by today’s ratio. Then take that from 1.'],
        solution: solution('One less the smaller ratio over the larger one.', items.map((q) => step(`**${q.ask}.** ${q.how}`, q.math)), 'Room = 1 less the smaller ratio over the larger one, for both kinds of promises.',
          'I ask how far EBITDA can fall. At four times with a limit of five it is 20%, because the same debt is five times EBITDA once EBITDA is down to 80. People often say 25%, and that is how much the debt could grow.'),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const ebitda = r.step(20, 90, 2), most = r.pick([3.5, 4, 4.5, 5, 5.5, 6]); return { ebitda, most, debt: r.step(80, 540, 5) }; }, (v) => whole((v.debt / v.ebitda) * 10, v.most * v.ebitda, v.debt / v.most) && v.debt / v.ebitda > v.most * 1.05 && v.debt / v.ebitda < v.most * 1.35);
    const [t] = testCovenants({ ebitda: v.ebitda, debt: v.debt, rate: 0.08 }, [{ kind: 'leverage', limit: v.most }]), repay = -t.room!, allowed = v.most * v.ebitda;
    return {
      kind: 'number', prompt: `${name} owes ${usd(v.debt)}. It promised its bank that its debt would stay at or below ${mx(v.most)} EBITDA. A bad year has brought EBITDA down to ${usd(v.ebitda)}. The owners can fix it in one of two ways: put in cash that repays debt, or put in cash that the contract allows to count as EBITDA. How much does each one take?`,
      fields: [
        blank('now', 'Debt to EBITDA now', t.actual!, 'x', { decimals: 1 }),
        blank('repay', 'Cash that repays debt', repay, 'usdm', { traps: [trap(t.missing, 'That is the other way, where the cash counts as EBITDA.'), trap(allowed, 'That is the debt it may have. How much is it above that?')] }),
        blank('cure', 'Cash that counts as EBITDA', t.missing, 'usdm', { traps: [trap(repay, 'That is what it takes to repay debt. Here every dollar is added to EBITDA.'), trap(t.lowest, 'That is the EBITDA it needs. How much of it is missing?')] }),
      ],
      hints: ['For the first way, find the most debt that this EBITDA allows. For the second, find the EBITDA that this debt needs.', `${v.most} times ${usd(v.ebitda)} is ${usd(allowed)}. And ${usd(v.debt)} over ${v.most} is ${usd(t.lowest)}.`],
      solution: solution(`${usd(repay)} to repay debt, or ${usd(t.missing)} that counts as EBITDA.`, [
        step('Where it stands.', `${usd(v.debt)} // ${usd(v.ebitda)} = ${mx(t.actual!)}`), step('The most debt this EBITDA allows, and what is above it.', `${usd(v.debt)} - ${v.most} * ${usd(v.ebitda)} = ${usd(repay)}`),
        step('The EBITDA this debt needs, and what is missing.', `${usd(v.debt)} // ${v.most} - ${usd(v.ebitda)} = ${usd(t.missing)}`), step(`The second way costs the owners ${v.most} times less. That is why lenders limit how often it may be used.`),
      ], 'Every dollar of EBITDA carries as many dollars of debt as the limit says. So cash that counts as EBITDA goes that much further than cash that repays debt.', `Debt is ${mx(t.actual!)} EBITDA and may be ${mx(v.most)}. To get there it could repay ${usd(repay)}. If the contract lets the owners’ cash count as EBITDA, ${usd(t.missing)} is enough. Either way I would call the bank before the test, since it can also ask for a fee and let it pass.`),
      seconds: 110,
    };
  }),

  drill('mkts.credit/bad-year', 'What a bad year does', [2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const sales = r.step(100, 600, 20), part = r.pick([0.4, 0.5, 0.6, 0.7]), fixed = r.step(20, 200, 5), fall = r.pick([0.05, 0.1, 0.15, 0.2]), interest = r.int(4, 40); return { sales, part, fixed, fall, interest, now: sales * (1 - part) - fixed, bad: sales * (1 - fall) * (1 - part) - fixed }; },
        (v) => whole(v.sales * (1 - v.fall), v.sales * v.part, v.sales * (1 - v.fall) * v.part, v.now, v.bad, (v.now / v.interest) * 10, (v.bad / v.interest) * 10) && v.now / v.sales > 0.12 && v.now / v.sales < 0.32 && v.bad / v.interest > 0.8 && v.now / v.interest < 5 && v.bad < 0.75 * v.now && v.bad > 0);
      const sales = v.sales * (1 - v.fall), move = sales * v.part, dropped = 1 - v.bad / v.now;
      return {
        kind: 'grid', unit: 'usdm', prompt: `The sales of ${name} fall by ${pct(v.fall)}. Materials and freight move with sales, at ${pct(v.part)} of them. Rent, salaries and interest stay as they are. What happens to EBITDA, and how often does it cover the interest?`,
        head: ['$ in millions', 'This year', 'Bad year'],
        rows: [
          { label: 'Sales', cells: [v.sales, ask(sales, 'usdm')] },
          { label: 'Costs that move', cells: [v.sales * v.part, ask(move, 'usdm', { traps: [trap(v.sales * v.part, `They are ${pct(v.part)} of sales, and sales are lower.`)] })] },
          { label: 'Costs that stay', cells: [v.fixed, v.fixed] },
          { label: 'EBITDA', total: true, cells: [v.now, ask(v.bad, 'usdm', { traps: [trap(v.now * (1 - v.fall), `EBITDA falls by more than sales do, because ${usd(v.fixed)} of costs stay.`), trap(sales - v.sales * v.part - v.fixed, 'A part of the costs falls along with sales.')] })] },
          { label: 'Interest', cells: [v.interest, v.interest] },
          { label: 'EBITDA to interest', cells: [{ given: roundTo(v.now / v.interest, 1), unit: 'x', decimals: 1 }, ask(v.bad / v.interest, 'x', { decimals: 1, traps: [trap((v.now * (1 - v.fall)) / v.interest, 'EBITDA falls by more than sales do.')] })] },
        ],
        hints: ['Go line by line. Which costs get smaller when the company sells less?', `Sales are ${usd(sales)}, and ${pct(v.part)} of that is ${usd(move)}.`],
        solution: solution(`EBITDA falls to ${usd(v.bad)}, which is ${pct(dropped, 0)} less, and covers the interest ${mx(v.bad / v.interest)}.`, [
          step('Sales in the bad year.', `${usd(v.sales)} * (1 - ${pct(v.fall)}) = ${usd(sales)}`), step('The costs that move with them.', `${usd(sales)} * ${pct(v.part)} = ${usd(move)}`), step('EBITDA, with the same rent and salaries.', `${usd(sales)} - ${usd(move)} - ${usd(v.fixed)} = ${usd(v.bad)}`),
          step('Interest is the same as well.', `${usd(v.bad)} // ${usd(v.interest)} = ${mx(v.bad / v.interest)}`),
        ], 'Costs that stay make EBITDA fall by more than sales. Interest is one more cost that stays.', `Sales fall by ${pct(v.fall)}, but ${usd(v.fixed)} of costs do not move, so EBITDA falls by about ${pct(dropped, 0)}, to ${usd(v.bad)}. The interest was covered ${mx(v.now / v.interest)} and now it is ${mx(v.bad / v.interest)}. That is why I lend less to a company with a lot of fixed costs.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const sales = r.step(200, 900, 20), kept = r.pick([0.25, 0.3, 0.4, 0.5]), fixed = r.step(20, 220, 5), interest = r.int(6, 40), capex = r.int(4, 30), due = r.pick([0, 5, 10, 15]), past = r.pick([0.1, 0.12, 0.15, 0.18, 0.2, 0.25]); return { sales, kept, fixed, interest, capex, due, past, left: sales * kept - fixed - interest - capex - due }; },
      (v) => { const fall = v.left / (v.sales * v.kept), e = v.sales * v.kept - v.fixed; return whole(v.sales * v.kept, v.sales * v.kept * v.past * 2, v.left, fall * 100) && v.left > 0 && fall >= 0.06 && fall <= 0.24 && Math.abs(fall - v.past) >= 0.02 && e / v.sales > 0.08 && e / v.sales < 0.3 && e / v.interest > 1.8; });
    const stays = v.fixed + v.interest + v.capex + v.due, brings = v.sales * v.kept, fall = v.left / brings, then = brings * (1 - v.past) - stays, through = then >= 0, others = [`${usd(v.interest)} of interest`, `${usd(v.capex)} for equipment`, ...(v.due ? [`${usd(v.due)} of debt that has to be repaid`] : [])];
    return {
      kind: 'number', prompt: `${name} sells ${usd(v.sales)} a year. Of each dollar, ${pct(1 - v.kept)} goes to materials and freight. Other costs are ${usd(v.fixed)}, whatever it sells. On top of that come ${list(others)}. Leave out taxes. In the last recession its sales fell by ${pct(v.past)}. What is left this year, what would be left in a year like that, and how far can sales fall before nothing is left? Put a minus in front of a shortfall.`,
      fields: [
        blank('left', 'Left over this year', v.left, 'usdm', { traps: [trap(v.left + v.interest + v.capex + v.due, `That is EBITDA. The company also has to pay ${list(others)}.`)] }),
        blank('then', 'Left over after a fall like that', then, 'usdm', { decimals: 1, traps: [trap(v.left * (1 - v.past), 'Only sales and materials fall. Everything else stays, so what is left falls by much more.'), trap(v.left - v.sales * v.past, `When a dollar of sales is lost, ${pct(1 - v.kept)} of it is saved on materials and freight.`), trap(-then, 'The size is right. Check whether something is left or missing.')] }),
        blank('fall', 'Fall in sales that uses it all up', fall, 'pct', { decimals: 1, traps: [trap(v.left / v.sales, `Each dollar of lost sales costs only ${pct(v.kept)} of a dollar, because materials are saved.`)] }),
      ],
      hints: [`Each dollar of sales brings ${pct(v.kept)} of a dollar toward all the costs that stay.`, `Sales bring ${usd(brings)}, and ${usd(stays)} has to be paid from it.`],
      solution: solution(`${usd(v.left)} is left today. Sales can fall by ${pct(fall)}, and the last recession took ${pct(v.past)}, so it would ${through ? 'get through' : 'not get through on its own'}.`, [
        step('What sales bring after materials and freight.', `${usd(v.sales)} * (1 - ${pct(1 - v.kept)}) = ${usd(brings)}`), step('Everything that stays.', `${usd(v.fixed)} + ${usd(v.interest)} + ${usd(v.capex)}${v.due ? ` + ${usd(v.due)}` : ''} = ${usd(stays)}`), step('What is left.', `${usd(brings)} - ${usd(stays)} = ${usd(v.left)}`),
        step('In a year like the last recession.', `${usd(brings)} * (1 - ${pct(v.past)}) - ${usd(stays)} = ${usd(then)}`), step('The fall that uses it all up.', `${usd(v.left)} // ${usd(brings)} = ${pct(fall)}`),
      ], 'What is left, over what sales bring after materials, is how far sales can fall.', `Sales bring ${usd(brings)} after materials, and ${usd(stays)} has to be paid whatever happens. So ${usd(v.left)} is left, and sales can fall by ${pct(fall)}. Last time they fell by ${pct(v.past)}. ${through ? `It would get through with ${usd(then)} to spare.` : `It would be ${usd(-then)} short, so I would want to see cash or a credit line that covers that.`}`),
      seconds: 180,
    };
  }),

  drill('mkts.credit/capacity', 'How much can it borrow?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ ebitda: r.step(20, 120, 5), turns: r.pick([3, 3.5, 4, 4.5, 5, 5.5, 6]), covers: r.pick([2, 2.5, 3, 4]), rate: r.pick([0.06, 0.07, 0.08, 0.09, 0.1]) }), (v) => { const c = v.ebitda / v.covers / v.rate, t = v.turns * v.ebitda; return whole(c, t, (v.ebitda / v.covers) * 2) && Math.abs(c - t) >= 0.08 * t && c / v.ebitda >= 2.4 && c / v.ebitda <= 7.5; });
      const cap = debtCapacity({ ebitda: v.ebitda, rate: v.rate, coverage: v.covers, leverage: v.turns }), byCover = cap.limits.find((x) => x.id === 'coverage')!.debt, byTurns = cap.limits.find((x) => x.id === 'leverage')!.debt, interest = v.ebitda / v.covers, strict = cap.binding === 'coverage';
      return {
        kind: 'number', prompt: `${name} makes ${usd(v.ebitda)} of EBITDA. A bank will lend at ${pct(v.rate)}. Its rules say that debt may be at most ${mx(v.turns)} EBITDA, and that EBITDA has to cover the interest at least ${mx(v.covers)}. How much debt does each rule allow, and how much can the company borrow?`,
        fields: [
          blank('turns', 'By the first rule', byTurns, 'usdm'),
          blank('cover', 'By the second rule', byCover, 'usdm', { traps: [trap(interest, 'That is the most interest. How much debt costs that much a year?'), trap(v.ebitda / v.rate, `Then all of EBITDA would go to interest. It has to be ${mx(v.covers)} the interest.`)] }),
          blank('most', 'It can borrow', cap.most, 'usdm', { traps: [trap(Math.max(byTurns, byCover), 'That breaks the other rule. Both have to hold.'), trap(byTurns + byCover, 'Those are two limits on the same debt.')] }),
        ],
        hints: ['Turn both rules into dollars of debt. The company has to keep both.', `For the second rule, the most interest is ${usd(v.ebitda)} over ${v.covers}, or ${usd(interest)} a year.`],
        solution: solution(`${usd(cap.most)}, because the ${strict ? 'interest' : 'size of the debt'} sets the limit.`, [
          step('The first rule.', `${v.turns} * ${usd(v.ebitda)} = ${usd(byTurns)}`), step('The most interest under the second rule.', `${usd(v.ebitda)} // ${v.covers} = ${usd(interest)}`), step('The debt that costs that much.', `${usd(interest)} // ${pct(v.rate)} = ${usd(byCover)}`), step('Both rules have to hold, so the lower one counts.'),
        ], 'Interest over the rate is debt. Then the lowest limit wins.', `${mx(v.turns)} EBITDA would be ${usd(byTurns)}. For the interest, ${usd(v.ebitda)} covered ${mx(v.covers)} is ${usd(interest)} a year, and at ${pct(v.rate)} that pays for ${usd(byCover)}. So the answer is ${usd(cap.most)}. ${strict ? 'When rates are high, it is the interest that stops you.' : `At ${pct(v.rate)} the interest would allow more, so it is the size of the debt that stops you.`}`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ ebitda: r.step(30, 120, 5), capex: r.step(5, 40, 1), covers: r.pick([1.5, 1.75, 2]), turns: r.pick([2, 2.5, 3, 3.5]), first: r.pick([0.07, 0.08, 0.09]), second: r.pick([0.11, 0.12, 0.125, 0.13, 0.14]) }),
      (v) => { const most = (v.ebitda - v.capex) / v.covers, bank = v.turns * v.ebitda, paid = bank * v.first, more = (most - paid) / v.second; return whole(most * 2, bank, paid * 2, more, ((bank + more) / v.ebitda) * 10) && more >= 0.4 * v.ebitda && more <= 2.6 * v.ebitda && v.capex > 0.1 * v.ebitda && v.capex < 0.4 * v.ebitda; });
    const bank = v.turns * v.ebitda, paid = bank * v.first, most = (v.ebitda - v.capex) / v.covers, more = debtCapacity({ ebitda: (most - paid) * v.covers, rate: v.second, coverage: v.covers }).most, all = bank + more;
    return {
      kind: 'number', prompt: `${name} makes ${usd(v.ebitda)} of EBITDA and spends ${usd(v.capex)} a year on equipment. A bank lends ${mx(v.turns)} EBITDA at ${pct(v.first)}. A fund will lend more on top at ${fine(v.second)}. Both want EBITDA less equipment to cover all of the interest at least ${mx(v.covers)}. How much can the fund lend, and how many times EBITDA does the company owe then? You may need a calculator.`,
      fields: [
        blank('most', 'Most interest a year', most, 'usdm', { decimals: 1, traps: [trap(v.ebitda / v.covers, 'Take the equipment off EBITDA first.'), trap(v.ebitda - v.capex, `That has to be ${mx(v.covers)} the interest.`)] }),
        blank('paid', 'Interest on the bank’s loan', paid, 'usdm', { decimals: 1 }),
        blank('more', 'The fund can lend', more, 'usdm', { decimals: 1, traps: [trap(most / v.second, 'The interest on the bank’s loan comes out of the same amount.'), trap((most - paid) / v.first, `The fund’s money costs ${fine(v.second)}.`)] }),
        blank('all', 'All debt to EBITDA', all / v.ebitda, 'x', { decimals: 1, traps: [trap(more / v.ebitda, 'Add the bank’s loan.')] }),
      ],
      hints: ['Start with the interest: how much a year can the company pay in all? The bank’s loan uses some of it.', `It can pay ${usd(most)} a year. The bank’s loan of ${usd(bank)} takes ${usd(paid)}.`],
      solution: solution(`The fund can lend ${usd(more)}. Then the company owes ${mx(all / v.ebitda)} EBITDA.`, [
        step('The most interest, after equipment.', `(${usd(v.ebitda)} - ${usd(v.capex)}) // ${v.covers} = ${usd(most)}`), step('The bank’s loan and what it costs a year.', `${v.turns} * ${usd(v.ebitda)} * ${pct(v.first)} = ${usd(paid)}`), step('What is left for the fund’s interest.', `${usd(most)} - ${usd(paid)} = ${usd(most - paid)}`),
        step('The loan that costs that much.', `${usd(most - paid)} // ${fine(v.second)} = ${usd(more)}`), step('All of the debt.', `(${usd(bank)} + ${usd(more)}) // ${usd(v.ebitda)} = ${mx(all / v.ebitda)}`),
      ], 'Interest is the budget. Cheap debt goes first, and what is left buys the expensive kind.', `After equipment there is ${usd(v.ebitda - v.capex)}, and covering that ${mx(v.covers)} leaves ${usd(most)} for interest. The bank’s loan takes ${usd(paid)}. The other ${usd(most - paid)} pays for ${usd(more)} at ${fine(v.second)}. In all that is ${mx(all / v.ebitda)} EBITDA. If EBITDA slips a little, the promise is broken, so I would not go right up to it.`),
      seconds: 180,
    };
  }),

  drill('mkts.credit/grade', 'Which side of the line?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const safe = [LAST_SAFE, ...rng.some([0, 2, 4, 5, 6, 7, 8], 2)], risky = [LAST_SAFE + 1, ...rng.some([11, 12, 13, 14, 15, 16, 17], 2)];
      const cards = rng.shuffle([...safe, ...risky].map((at) => { const m = rng.chance(0.5); return { text: written(at, m, rng), bin: at <= LAST_SAFE ? 'may' : 'may not', why: placeOf(at, m) }; }));
      return {
        kind: 'sort', prompt: `The pension plan of ${name} may only buy bonds that are investment grade. Which of these six may it buy?`,
        bins: [{ id: 'may', label: 'It may buy this' }, { id: 'may not', label: 'It may not' }], cards,
        hints: ['Two agencies use the same letters. Moody’s has its own way of writing the same steps.', 'The line runs under BBB- at S&P and Fitch, which Moody’s writes as Baa3.'],
        solution: solution('Down to BBB- or Baa3 is investment grade. Everything below is high yield.', cardSteps(cards), 'BBB- and Baa3 are the last steps of investment grade. BB+ and Ba1 are the first steps of high yield.', 'Investment grade ends at BBB minus, or Baa3 at Moody’s. Below that it is called high yield, or junk. The line matters because many funds and insurers may own little or nothing below it, so a company that falls through it loses a lot of buyers at once.'),
        seconds: 45,
      };
    }
    const at = draw(rng, (r) => [LAST_SAFE, LAST_SAFE + 1, ...r.some([1, 3, 4, 5, 6, 7, 12, 13, 14, 15, 16, 17], 3)].sort((x, y) => x - y), (xs) => xs.filter((x) => x <= LAST_SAFE).length >= 2 && xs.filter((x) => x > LAST_SAFE).length >= 2), first = rng.chance(0.5);
    const items = at.map((x, i) => ({ x, text: written(x, i % 2 === 0 ? first : !first, rng), moodys: i % 2 === 0 ? first : !first }));
    return {
      kind: 'order', prompt: `A fund that lends to companies like ${name} holds five bonds, and two agencies have rated them in their own way. Put them in order, from the safest to the riskiest.`,
      items: items.map((x) => x.text), first: 'Safest', last: 'Riskiest',
      hints: ['Put them all on one scale. At Moody’s, 1 is the best of a letter and 3 the worst. At S&P and Fitch, plus is the best and minus the worst.', 'Baa is BBB, Ba is BB, and Caa is CCC. BBB- is the same as Baa3.'],
      solution: solution('Translate Moody’s into the letters of the other two, then read down the scale.', items.map((x) => step(`**${x.text}.** ${placeOf(x.x, x.moodys)}`)), 'Moody’s 1, 2 and 3 are plus, plain and minus. Baa3 is BBB-, and Ba1 is BB+.', 'I put them on one scale. Moody’s writes Baa where the others write BBB, and Ba for BB. Its 1, 2 and 3 stand for plus, plain and minus. The step between Baa3 and Ba1 matters the most, because that is where investment grade ends and many buyers have to stop.'),
      seconds: 65,
    };
  }),

  drill('mkts.credit/two-sides', 'Who is better off?', [2], (rng) => {
    const name = companyName(rng), cards = deal(rng, SIDES, { lenders: 2, owners: 2, both: 2 });
    return {
      kind: 'sort', prompt: `A fund has lent money to ${name} and to five other companies. This is what each of the six has just done. Who is better off: the people who lent to it, the people who own it, or both?`,
      bins: [{ id: 'lenders', label: 'Its lenders' }, { id: 'owners', label: 'Its owners' }, { id: 'both', label: 'Both' }], cards,
      hints: ['A lender gets its interest and no more, however well things go. So it cares about what could go wrong.', 'Ask two things: does it make being paid back more certain, and who gets the gain if it works?'],
      solution: solution('Lenders want certainty. Owners want the upside.', cardSteps(cards), 'A lender can lose its money and never gets more than its interest, so it likes whatever makes the company steadier and owe less.', 'An owner asks how good it can get, and a lender asks how bad it can get. The best a lender can do is be paid on time. So more debt, more risk and cash that leaves the company help owners at the lender’s expense, and that is what the promises in a loan contract are for.'),
      seconds: 70,
    };
  }),

  drill('mkts.credit/due', 'Can it pay what falls due?', [2, 3], (rng, level) => {
    const name = level === 2 ? companyName(rng) : maker(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const line = r.step(20, 120, 10); return { cash: r.step(5, 60, 5), keep: r.pick([5, 10, 15]), free: r.step(5, 70, 5), line, used: r.step(0, 100, 5), due: r.step(30, 260, 5) }; },
        (v) => { const has = v.cash - v.keep + v.free + v.line - v.used; return v.used > 0 && v.used < v.line && v.cash > v.keep && Math.abs(has - v.due) >= 5 && Math.abs(has - v.due) <= 45 && v.line - v.used !== v.used; });
      const open = v.line - v.used, has = v.cash - v.keep + v.free + open, left = has - v.due, ok = left > 0;
      return {
        kind: 'number', prompt: `${name} has to repay ${usd(v.due)} within the next twelve months. Can it? It needs ${usd(v.keep)} of its cash to run the business from day to day. Put a minus in front of a shortfall.`,
        show: [facts([fact('Cash today', v.cash, 'usdm'), fact('Cash the business should bring in over the year', v.free, 'usdm'), fact('Credit line in all', v.line, 'usdm'), fact('Drawn on that line already', v.used, 'usdm')])],
        fields: [
          blank('open', 'Still open on the credit line', open, 'usdm', { traps: [trap(v.line, `It has already used ${usd(v.used)} of that.`), trap(v.used, 'That is the part it has used.')] }),
          blank('has', 'All it can use', has, 'usdm', { traps: [trap(has + v.keep, `${usd(v.keep)} has to stay in the business.`), trap(has - open, 'Add what it can still draw on the line.'), trap(has + v.used, 'A part of the line is used already.')] }),
          blank('left', 'Left after repaying', left, 'usdm', { traps: [trap(-left, 'The size is right. Check whether something is left or missing.')] }),
        ],
        hints: ['Three places the money can come from: cash it does not need, cash that comes in, and what is still open on the line.', `It can spare ${usd(v.cash - v.keep)} of its cash and draw ${usd(open)} more.`],
        solution: solution(ok ? `Yes, with ${usd(left)} to spare.` : `No. It is ${usd(-left)} short.`, [
          step('What it can still draw.', `${usd(v.line)} - ${usd(v.used)} = ${usd(open)}`), step('Everything it can use.', `${usd(v.cash)} - ${usd(v.keep)} + ${usd(v.free)} + ${usd(open)} = ${usd(has)}`), step('Less what falls due.', `${usd(has)} - ${usd(v.due)} = ${usd(left)}`),
          step(ok ? 'It works if the year goes as planned. The bank may also refuse to pay out the line when a promise has been broken.' : 'It has to borrow the money somewhere else, sell something, or ask the lenders for more time.'),
        ], 'Cash it can spare, plus cash coming in, plus the open part of the line, against what falls due in twelve months.', `It can spare ${usd(v.cash - v.keep)} of cash, expects ${usd(v.free)}, and has ${usd(open)} open on its line, which is ${usd(has)} against ${usd(v.due)}. So it is ${ok ? `fine by ${usd(left)}, and I would ask what happens if the year goes worse than planned` : `${usd(-left)} short, and it should talk to lenders now, while it has a year left`}.`),
        seconds: 85,
      };
    }
    const v = draw(rng, (r) => ({ owed: r.step(40, 160, 5), old: r.step(5, 30, 5), goods: r.step(20, 120, 10), on: r.pick([0.8, 0.85]), half: r.pick([0.4, 0.5, 0.6]), line: r.step(50, 150, 10), used: r.step(10, 80, 5), promised: r.pick([2, 4, 5, 6, 8]), need: r.step(10, 70, 5) }),
      (v) => { const base = (v.owed - v.old) * v.on + v.goods * v.half, open = Math.min(base, v.line) - v.used - v.promised; return whole(base, (v.owed - v.old) * v.on * 2) && v.old < 0.25 * v.owed && Math.abs(base - v.line) >= 5 && Math.abs(base - v.line) <= 0.45 * v.line && open >= 8 && Math.abs(open - v.need) >= 3 && Math.abs(open - v.need) <= 25; });
    const good = v.owed - v.old, base = good * v.on + v.goods * v.half, most = Math.min(base, v.line), open = most - v.used - v.promised, short = v.need - open, capped = base < v.line;
    return {
      kind: 'number', prompt: `The bank of ${name} lends against what customers owe and against the goods in its warehouse. It counts ${pct(v.on)} of the bills, except for bills that are more than 90 days old, and ${pct(v.half)} of the goods. Before the holidays the company needs ${usd(v.need)} to buy more, and the bank counts those goods only once they have arrived. How much can it still draw? You may need a calculator.`,
      show: [facts([fact('Customers owe', v.owed, 'usdm'), fact('Of that, older than 90 days', v.old, 'usdm'), fact('Goods in the warehouse', v.goods, 'usdm'), fact('Size of the credit line', v.line, 'usdm'), fact('Drawn already', v.used, 'usdm'), fact('Promised to suppliers in letters of credit', v.promised, 'usdm')])],
      fields: [
        blank('base', 'What the bank lends against, after its discounts', base, 'usdm', { decimals: 1, traps: [trap(v.owed * v.on + v.goods * v.half, 'Bills older than 90 days do not count.'), trap(good + v.goods, 'The bank counts only a part of each.')] }),
        blank('open', 'It can still draw', open, 'usdm', { decimals: 1, traps: [trap((capped ? v.line : base) - v.used - v.promised, capped ? `The line is ${usd(v.line)}, but the bank only lends against ${usd(base)}.` : `The bank would lend against ${usd(base)}, but the line ends at ${usd(v.line)}.`), trap(most - v.used, 'The bank has promised money to suppliers in letters of credit, so those use up the line as well.'), trap(most, 'A part of that is used already.')] }),
        blank('short', short > 0 ? 'Missing to pay for the new goods' : 'Left once the new goods are paid for', Math.abs(short), 'usdm', { decimals: 1 }),
      ],
      hints: ['Work out what the bank lends against first. Then compare it with the size of the line and take the lower one.', `${pct(v.on)} of ${usd(good)} and ${pct(v.half)} of ${usd(v.goods)} make ${usd(base)}. The line ends at ${usd(v.line)}.`],
      solution: solution(`It can draw ${usd(open)} more, so ${short > 0 ? `${usd(short)} is missing` : `${usd(-short)} is left`}.`, [
        step('Bills that count.', `${usd(v.owed)} - ${usd(v.old)} = ${usd(good)}`), step('What the bank lends against.', `${usd(good)} * ${pct(v.on)} + ${usd(v.goods)} * ${pct(v.half)} = ${usd(base)}`), step(capped ? `That is below the line of ${usd(v.line)}, so it sets the limit.` : `That is above the line, so the limit is ${usd(v.line)}.`),
        step('Take off what is drawn and what is promised in letters of credit.', `${usd(most)} - ${usd(v.used)} - ${usd(v.promised)} = ${usd(open)}`), step('Against what it needs.', short > 0 ? `${usd(v.need)} - ${usd(open)} = ${usd(short)}` : `${usd(open)} - ${usd(v.need)} = ${usd(-short)}`),
        ...(capped ? [step(`Once the new goods have arrived, the bank counts ${pct(v.half)} of them as well. They have to be paid for first.`)] : []),
      ], 'The lower of the two counts: the size of the line, or what the bank lends against. Then take off what is used.', `The bank lends against ${usd(base)} of bills and goods, and the line is ${usd(v.line)}, so ${usd(most)} is the limit. ${usd(v.used)} is drawn and ${usd(v.promised)} is tied up in letters of credit. That leaves ${usd(open)}. ${capped ? 'If sales slow down, there are fewer bills, and the line shrinks just when the company needs it.' : 'It would need a larger line to use the rest of what it owns.'}`),
      seconds: 170,
    };
  }),

  drill('mkts.credit/say-it', 'Say it: would you lend?', [2], (rng) => {
    const v = draw(rng, (r) => { const ebitda = r.step(20, 100, 5), rate = r.pick([0.08, 0.09, 0.1]), debt = r.step(50, 450, 10), capex = r.step(4, 30, 1), fall = r.pick([0.1, 0.2, 0.3, 0.4]), worth = r.pick([6, 7, 8]); return { ebitda, rate, debt, capex, fall, worth }; },
      (v) => { const interest = v.debt * v.rate, bad = v.ebitda * (1 - v.fall) - v.capex, most = bad / v.rate; return whole(interest, bad, most / 5, (v.ebitda / interest) * 10) && v.debt / v.ebitda >= 2.5 && v.debt / v.ebitda <= 5 && whole((v.debt / v.ebitda) * 10) && v.capex >= 0.1 * v.ebitda && v.capex <= 0.35 * v.ebitda && bad / interest >= 0.5 && bad / interest <= 1.9 && Math.abs(bad / interest - 1) >= 0.12 && most > 0 && (bad >= interest ? v.debt : most) <= 0.65 * v.ebitda * v.worth; });
    const name = companyName(rng), interest = v.debt * v.rate, low = v.ebitda * (1 - v.fall), bad = low - v.capex, most = bad / v.rate, value = v.ebitda * v.worth, yes = bad >= interest, part = v.debt / value;
    return {
      kind: 'recall', prompt: `The interviewer says: “${name} makes ${usd(v.ebitda)} of EBITDA and spends ${usd(v.capex)} a year on equipment. In its worst year EBITDA fell by ${pct(v.fall)}. Companies like it sell for about ${v.worth} times EBITDA. It wants to borrow ${usd(v.debt)} at ${pct(v.rate)}, and it has no other debt. Would you lend?” Leave out taxes. Say your answer out loud, then check it.`,
      points: [
        { id: 'cover', text: `Compares earnings with interest: ${usd(v.ebitda)} against ${usd(interest)}, or ${mx(v.ebitda / interest)}.`, must: true },
        { id: 'bad', text: `Looks at the worst year: ${usd(low)} of EBITDA, and ${usd(bad)} after equipment, against ${usd(interest)} of interest.`, must: true },
        { id: 'worth', text: `Asks what the lender could get back: the company is worth about ${usd(value)}, and the loan is ${pct(part, 0)} of that.` },
        { id: 'answer', text: yes ? 'Gives an answer: yes, because even the worst year pays the interest.' : `Gives an answer: not that much. The worst year pays the interest on about ${usd(most)}.`, must: true },
        { id: 'terms', text: 'Names something to ask for, such as being first in line, a limit on more debt, or a test every quarter.' },
      ],
      talk: 60,
      follow: [
        { ask: 'What would you want to know that is not in the numbers?', answer: 'Who its customers are and whether one of them could leave, why EBITDA fell in that year, and who runs the company. I would also ask what it wants the money for.' },
        { ask: `What if companies like it sold for ${v.worth - 2} times in a bad year?`, answer: `Then with EBITDA at ${usd(low)} it would be worth about ${usd(low * (v.worth - 2))}, against a loan of ${usd(v.debt)}. ${low * (v.worth - 2) >= 1.1 * v.debt ? 'The lender would still get its money back, though with less room.' : low * (v.worth - 2) >= v.debt ? 'The lender would get its money back with next to nothing to spare.' : 'The lender would not get all of its money back from a sale.'} Both numbers fall at the same time, which is why I look at the bad year.` },
      ],
      hints: ['Two questions: can it pay the interest every year, and do you get your money back if it goes wrong?', `The interest is ${usd(interest)} a year. In the worst year ${usd(bad)} is left after equipment.`],
      solution: solution(yes ? `Yes. Even in its worst year ${usd(bad)} is there to pay ${usd(interest)} of interest.` : `Not ${usd(v.debt)}. The worst year pays the interest on about ${usd(most)}.`, [
        step('A year of interest.', `${usd(v.debt)} * ${pct(v.rate)} = ${usd(interest)}`), step('How often EBITDA covers it today.', `${usd(v.ebitda)} // ${usd(interest)} = ${mx(v.ebitda / interest)}`), step('What is left in the worst year, after equipment.', `${usd(v.ebitda)} * (1 - ${pct(v.fall)}) - ${usd(v.capex)} = ${usd(bad)}`),
        step(yes ? 'That is more than the interest, so the loan gets through the worst year.' : 'That is less than the interest. This is the loan whose interest it could pay.', yes ? undefined : `${usd(bad)} // ${pct(v.rate)} = ${usd(most)}`), step('And if it had to be sold.', `${usd(v.debt)} // (${v.worth} * ${usd(v.ebitda)}) = ${pct(part, 0)}`),
      ], 'Size a loan to the worst year, and then ask what you could get back.', yes
        ? `Yes. EBITDA covers the interest ${mx(v.ebitda / interest)}. In its worst year it would have ${usd(bad)} after equipment, and the interest is ${usd(interest)}, so it still pays. If it had to be sold, my loan is about ${pct(part, 0)} of what it is worth. I would want to be first in line and to see its numbers every quarter.`
        : `Not that much. EBITDA covers the interest ${mx(v.ebitda / interest)} today. In its worst year it would have ${usd(bad)} after equipment, and the interest is ${usd(interest)}, so it would have to borrow just to pay me. I would lend about ${usd(most)} at the most, or ask the owners to put in more money.`),
      seconds: 90,
    };
  }),
];
