/** Loans and leases: what is owed, what it costs each year, and what counts as debt. */
import { list } from '~/core/fmt';
import { $, companyName, drill, fact, facts, many, n, options, pct, ps, solution, step, trap, x as times, type Drill } from '~/drills/kit';
import { annuity } from '~/finance/tvm';
import { addsUp, ask, blank, cardSteps, deal, draw, named, whole, type Card } from './_kit';

const years = (count: number): string[] => ['$ in millions', ...Array.from({ length: count }, (_, i) => `Year ${i + 1}`)];
/** Principal parts of a loan with equal payments: each is the one before times (1 + rate), so the sums come out even. */
const LEVEL: { rate: number; parts: number[] }[] = [{ rate: 0.1, parts: [100, 110, 121] }, { rate: 0.05, parts: [200, 210, 220.5] }, { rate: 0.08, parts: [156.25, 168.75, 182.25] }, { rate: 0.1, parts: [200, 220, 242] }, { rate: 0.2, parts: [50, 60, 72] }, { rate: 0.125, parts: [64, 72, 81] }];

const LEASES: Card[] = [
  ['A truck that becomes yours at the end for nothing', 'fin', 'Ownership passes to you, so you are really buying it over time.'],
  [(r) => `A machine you can buy for $1 at the end, when it should still be worth ${$(r.int(3, 9))}`, 'fin', 'You are sure to use an option like that, so you will end up owning it.'],
  [(r) => `A plane that should last 25 years, leased new for ${r.int(20, 23)}`, 'fin', 'You use it for most of its life.'],
  ['A press built to make only your product, which nobody else could use', 'fin', 'The owner has no other use for it, so you are using up all of it.'],
  [(r) => `A ship worth ${$(50)}, with payments worth ${$(r.int(46, 49))} today`, 'fin', 'You pay for nearly all of its value.'],
  [(r) => { const g = r.int(5, 8); return `A machine worth ${$(40)}. The payments are worth ${$(38 - g)} today, and you guarantee ${$(g)} more of its value at the end, also in today’s money.`; }, 'fin', 'Together that is $38m of $40m, or 95%. What you guarantee counts as well.'],
  [(r) => `An office floor for ${r.int(5, 10)} years, in a building that should stand for 50`, 'op', 'You use a small part of its life and give it back.'],
  [(r) => `A crane that should last 15 years, leased for ${r.int(2, 4)}, with payments worth ${pct(r.step(0.15, 0.3, 0.05))} of its price`, 'op', 'Most of its life and most of its value go back to the owner.'],
  ['A copier for two of the eight years it should last. You can buy it at the end for whatever it is worth then.', 'op', 'Paying the full value is no bargain, so nobody can be sure you will buy it.'],
  [(r) => `A plane that should last 25 years, leased for ${r.int(8, 12)}, with payments worth ${pct(r.step(0.45, 0.65, 0.05))} of its price`, 'op', 'The owner gets it back with much of its life left.'],
  ['A warehouse for 10 years, with the choice to stay five more at the going rent. It should last 50.', 'op', 'Staying at the going rent is no bargain, and 15 years would still be a small part of its life.'],
  [(r) => `Land for ${r.int(25, 40)} years, with payments worth ${pct(r.step(0.5, 0.7, 0.05))} of its value`, 'op', 'Land does not wear out, so even a long lease is a small part of its life.'],
  [(r) => `A new truck for ${r.int(2, 4)} years. It should last 10, and many other firms could use it next.`, 'op', 'You give it back with most of its life left.'],
];
const PLAIN = new Set([0, 2, 3, 4, 6, 7, 9, 12]);

export const drills: Drill[] = [
  drill('acct.debt/table', 'Loan table', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), cell = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { traps });
    if (level === 1) {
      const v = draw(rng, (r) => { const count = r.pick([3, 4]), part = r.step(10, 80, 5); return { count, part, stay: r.pick([0, 0, 1, 2]) * part, rate: r.pick([0.04, 0.05, 0.06, 0.08, 0.1]) }; }, (v) => whole((v.part * v.count + v.stay) * v.rate * 10, v.part * v.rate * 10)), open = Array.from({ length: v.count }, (_, i) => v.part * (v.count - i) + v.stay), interest = open.map((o) => o * v.rate);
      return {
        kind: 'grid', unit: 'usdm', prompt: `${name} borrows ${$(open[0])} at ${pct(v.rate)}. It pays back ${$(v.part)} at the end of each year${v.stay ? `, and the last ${$(v.stay)} later on` : ''}. Interest is charged on what it owes at the start of the year. Fill in the table.`, head: years(v.count),
        rows: [
          { label: 'Owed at the start', cells: open.map((o, i) => (i === 0 ? o : cell(o, trap(open[0], 'That is the loan at the very start. Take off what has been paid back.')))) }, { label: 'Interest', cells: interest.map((x, i) => cell(x, i > 0 && trap(interest[0], 'You used the full loan. Interest falls as the loan is paid back.'), trap((open[i] - v.part) * v.rate, 'You used the end of the year. Interest here is on what is owed at the start.'))) },
          { label: 'Paid back', cells: open.map(() => v.part) }, { label: 'Total cash to the lender', cells: interest.map((x) => cell(x + v.part, trap(x, 'Add what is paid back.'), trap(v.part, 'Add the interest.'))) }, { label: 'Owed at the end', cells: open.map((o, i) => cell(o - v.part, trap(o - v.part - interest[i], 'Interest does not pay down the loan. Only the money paid back does.'))), total: true },
        ],
        hints: ['Interest is the rate times what is owed at the start of that year.', `In year 1 it is ${pct(v.rate)} of ${$(open[0])}.`],
        solution: solution(`Interest is ${list(interest.map((x) => $(x)))}, and it owes ${$(v.stay)} at the end.`, [step('Interest in year 1.', `${$(open[0])} * ${pct(v.rate)} = ${$(interest[0])}`), step('The loan goes down by what is paid back.', `${$(open[0])} - ${$(v.part)} = ${$(open[1])}`), step('Year 2 starts there, so interest is lower.', `${$(open[1])} * ${pct(v.rate)} = ${$(interest[1])}`), step(`Each year interest falls by the same amount, ${$(v.part * v.rate)}.`)], 'Interest is on what is still owed. Only money paid back brings the loan down.', `Each year it pays ${pct(v.rate)} on what it owes at the start, plus ${$(v.part)} of the loan. So interest falls every year. The interest is a cost on the income statement. The ${$(v.part)} is a financing cash flow and never touches the income statement.`),
        seconds: 100,
      };
    }
    if (level === 2) {
      const { rate, parts } = rng.pick(LEVEL), k = rng.pick(rate === 0.08 ? [1, 2, 4] : [0.5, 1, 2, 3]), back = parts.map((p) => p * k), loan = back.reduce((s, x) => s + x, 0), pay = back[0] + loan * rate, open = [loan, loan - back[0], back[2]], interest = open.map((o) => o * rate), two = { decimals: 2 };
      const cell2 = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { ...two, traps });
      return {
        kind: 'grid', unit: 'usdm', decimals: whole(...back, loan, pay) ? 0 : whole(...[...back, loan, pay].map((x) => x * 10)) ? 1 : 2, prompt: `${name} borrows ${$(loan, 2)} at ${pct(rate)} for three years. It pays the lender the same amount at the end of each year, ${$(pay, 2)}, like a mortgage. Part of each payment is interest and the rest pays down the loan. Split them.`, head: years(3),
        rows: [
          { label: 'Owed at the start', cells: open.map((o, i) => (i === 0 ? o : cell2(o, trap(open[i - 1] - pay, 'Part of the payment was interest. Only the rest brings the loan down.')))) }, { label: 'Payment', cells: [pay, pay, pay] },
          { label: 'Of that, interest', cells: interest.map((x, i) => cell2(x, i > 0 && trap(interest[0], 'That is interest on the full loan. Some has been paid back.'))) }, { label: 'Of that, paid back', cells: back.map((b, i) => cell2(b, trap(loan / 3, 'The payments are equal, but the split changes. Take interest off the payment.'), trap(pay, 'Part of that is interest.'), i > 0 && trap(back[0], 'Interest is lower now, so more of the payment pays down the loan.'))) }, { label: 'Owed at the end', cells: back.map((b, i) => cell2(open[i] - b, trap(open[i] - pay, 'Part of the payment was interest. Only the rest brings the loan down.'))), total: true },
        ],
        hints: ['Interest is the rate times what is owed at the start. The rest of the payment pays down the loan.', `In year 1 interest is ${$(interest[0], 2)}, so ${$(back[0], 2)} pays down the loan.`],
        solution: solution(`It pays back ${list(back.map((b) => $(b, 2)))}, and the loan ends at zero.`, [step('Interest in year 1.', `${$(loan, 2)} * ${pct(rate)} = ${$(interest[0], 2)}`), step('The rest pays down the loan.', `${$(pay, 2)} - ${$(interest[0], 2)} = ${$(back[0], 2)}`), step('Year 2 starts lower, so more of the payment goes to the loan.', `${$(pay, 2)} - ${$(open[1], 2)} * ${pct(rate)} = ${$(back[1], 2)}`), step('In year 3 the payment clears what is left.', `${$(open[2], 2)} - ${$(back[2], 2)} = $0m`)], 'With equal payments, the interest part gets smaller every year and the part that pays down the loan gets bigger.', `The payment never changes, but the split does. Interest is ${$(interest[0], 1)} in year 1 and ${$(interest[2], 1)} in year 3, because less is owed. The amount paid back grows by ${pct(rate)} a year, the same as the interest rate, which is a quick way to check the table.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => { const ebitda = [r.step(80, 200, 10)]; for (let i = 1; i < 4; i++) ebitda.push(ebitda[i - 1] + r.step(-30, 20, 10)); return { ebitda, debt: ebitda[0] * r.pick([4, 4.5, 5]), back: r.step(10, 40, 10), rate: r.pick([0.08, 0.1]), max: r.pick([4.5, 5, 5.5]) }; }, (v) => { const d = v.ebitda.map((_, i) => v.debt - v.back * (i + 1)), lev = d.map((x, i) => x / v.ebitda[i]), bad = lev.filter((l) => l > v.max).length; return v.ebitda.every((e) => e >= 50) && d.every((x) => x > 100) && whole(...d.map((x) => (x + v.back) * v.rate)) && bad >= 1 && bad <= 2 && lev[0] <= v.max - 0.1 && lev.every((l) => Math.abs(l - v.max) >= 0.08) && lev[3] < 9; });
    const close = v.ebitda.map((_, i) => v.debt - v.back * (i + 1)), interest = close.map((c) => (c + v.back) * v.rate), lev = close.map((c, i) => c / v.ebitda[i]), cover = v.ebitda.map((e, i) => e / interest[i]), first = lev.findIndex((l) => l > v.max), small = Math.ceil(close[first] / v.max);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} owes ${$(v.debt)} at ${pct(v.rate)} and pays back ${$(v.back)} at the end of each year. Its lenders insist that debt at year end stays at or below ${times(v.max)} EBITDA. Fill in the table. When does it break the promise?`, head: years(4),
      rows: [
        { label: 'EBITDA', cells: v.ebitda }, { label: 'Debt at year end', cells: close.map((c, i) => ask(c, 'usdm', { decimals: 0, traps: [trap(c + v.back, i === 0 ? 'Take off what it paid back this year.' : 'That is where the year starts. Take off what it paid back.')] })) },
        { label: 'Interest on opening debt', cells: interest.map((x, i) => ask(x, 'usdm', { decimals: 0, traps: [trap(close[i] * v.rate, 'That is on year-end debt. The question asks for opening debt.')] })) },
        { label: 'Debt over EBITDA', cells: lev.map((l, i) => ask(l, 'x', { within: { abs: 0.06 }, traps: [trap(v.ebitda[i] / close[i], 'That is upside down.')] })) }, { label: 'EBITDA over interest', cells: cover.map((c, i) => ask(c, 'x', { within: { abs: 0.06 }, traps: [trap(interest[i] / v.ebitda[i], 'That is upside down.')] })) },
      ],
      hints: ['Debt falls by the same amount every year. EBITDA does not move that evenly.', `At the end of year 1 it owes ${$(close[0])}, which is ${times(lev[0], 1)} EBITDA.`],
      solution: solution(`It breaks the promise in year ${first + 1}, when debt is ${times(lev[first], 1)} EBITDA.`, [step('Debt at the end of year 1.', `${$(v.debt)} - ${$(v.back)} = ${$(close[0])}`), step('Interest on what it owed at the start.', `${$(v.debt)} * ${pct(v.rate)} = ${$(interest[0])}`), step('Debt over EBITDA, and EBITDA over interest.', `${$(close[0])} / ${$(v.ebitda[0])} = ${times(lev[0], 1)}, ${$(v.ebitda[0])} / ${$(interest[0])} = ${times(cover[0], 1)}`), step(`Do the same each year. In year ${first + 1} EBITDA is only ${$(v.ebitda[first])}.`, `${$(close[first])} / ${$(v.ebitda[first])} = ${times(lev[first], 1)}`)], 'Leverage moves with EBITDA as much as with debt. A company can pay down debt every year and still break its limit.', `Debt goes down every year, but in year ${first + 1} EBITDA drops to ${$(v.ebitda[first])}, so leverage goes to ${times(lev[first], 1)}, above the ${times(v.max)} limit. At that level of debt it needs about ${$(small)} of EBITDA to stay inside.`),
      seconds: 180,
    };
  }),

  drill('acct.debt/pik', 'Interest that adds to the loan', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const rate = rng.pick([0.1, 0.1, 0.05, 0.08, 0.12, 0.2]), span = rng.pick([2, 3]), loan = rng.pick([50, 100, 100, 200, 300, 400]), end = loan * (1 + rate) ** span, simple = loan * (1 + rate * span), steps = Array.from({ length: span }, (_, i) => loan * (1 + rate) ** i);
      return {
        kind: 'number', prompt: `${name} borrows ${$(loan)} at ${pct(rate)}. It pays no cash interest. Each year the interest is added to the loan. What does it owe after ${many(span, 'year')}, and what interest does the income statement show in year ${span}?`,
        fields: [blank('owed', `Owed after ${many(span, 'year')}`, end, 'usdm', { traps: [trap(simple, 'You charged interest on the first amount only. Interest that was added earns interest too.'), trap(loan, 'That is what it borrowed. The interest was added on top.')] }), blank('interest', `Interest expense in year ${span}`, steps[span - 1] * rate, 'usdm', { traps: [trap(loan * rate, `That was year 1. By year ${span} the loan is bigger.`), trap(0, 'No cash is paid, but it is still a cost. The company owes more every year.'), trap(end - loan, 'That is all the years together.')] })],
        hints: ['Each year, add the interest to what is owed. Next year’s interest is on the bigger number.', `After year 1 it owes ${$(loan * (1 + rate))}.`],
        solution: solution(`It owes ${$(end)}, and interest in year ${span} is ${$(steps[span - 1] * rate)}.`, [...steps.map((s, i) => step(`Year ${i + 1}: ${$(s, 2)} of loan, ${$(s * rate, 2)} of interest.`, `${$(s, 2)} * ${n(1 + rate, 2)} = ${$(s * (1 + rate), 2)}`))], 'Interest paid in kind is still a cost. It is added to the loan, so it earns interest itself.', `Interest is added to the loan, so it grows by ${pct(rate)} a year, from ${$(loan)} to ${$(end)}. The expense hits the income statement every year, and it is added back on the cash flow statement because no cash leaves.`),
        seconds: 55,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ loan: r.pick([100, 200, 250, 300, 400, 500]), cash: r.pick([0.05, 0.06, 0.08, 0.1]), pik: r.pick([0.02, 0.04, 0.05, 0.1]) }), (v) => whole(v.loan * (1 + v.pik) ** 2 * 10, v.loan * (1 + v.pik) * (v.cash + v.pik) * 10)), one = v.loan * (1 + v.pik), two = one * (1 + v.pik);
      return {
        kind: 'number', prompt: `${name} borrows ${$(v.loan)} at ${pct(v.cash + v.pik)}. Of that, ${pct(v.cash)} is paid in cash each year and ${pct(v.pik)} is added to the loan. In year 2, what interest does the income statement show, how much cash does it pay, and what does it owe at the end?`,
        fields: [
          blank('expense', 'Interest expense in year 2', one * (v.cash + v.pik), 'usdm', { traps: [trap(v.loan * (v.cash + v.pik), 'That was year 1. The loan is bigger now.'), trap(one * v.cash, 'That is only the cash part. Interest that is added to the loan is a cost too.')] }),
          blank('cash', 'Cash interest in year 2', one * v.cash, 'usdm', { traps: [trap(v.loan * v.cash, 'The cash part is charged on the whole loan, and the loan has grown.'), trap(one * (v.cash + v.pik), 'Part of that is added to the loan instead of paid.')] }),
          blank('owed', 'Owed at the end of year 2', two, 'usdm', { traps: [trap(v.loan * (1 + 2 * v.pik), 'You added the same amount twice. In year 2 the interest is on a bigger loan.'), trap(v.loan * (1 + v.cash + v.pik) ** 2, 'Only the part that is not paid in cash is added.'), trap(one, 'That is after year 1.')] }),
        ],
        hints: ['Find what it owes at the start of year 2 first.', `It owes ${$(one)} at the start of year 2.`],
        solution: solution(`${$(one * (v.cash + v.pik))} of expense, ${$(one * v.cash)} of it in cash, and ${$(two)} owed.`, [step('Year 1 adds the unpaid part to the loan.', `${$(v.loan)} * ${n(1 + v.pik, 2)} = ${$(one)}`), step('Year 2’s expense is the full rate on that.', `${$(one)} * ${pct(v.cash + v.pik)} = ${$(one * (v.cash + v.pik))}`), step('The cash part.', `${$(one)} * ${pct(v.cash)} = ${$(one * v.cash)}`), step('The rest is added.', `${$(one)} * ${n(1 + v.pik, 2)} = ${$(two)}`)], 'Both parts are charged on the whole loan. The part added makes both grow.', `At the start of year 2 it owes ${$(one)}. Total interest is ${pct(v.cash + v.pik)} of that, ${$(one * (v.cash + v.pik))}, and only ${$(one * v.cash)} goes out in cash. The other ${$(one * v.pik)} is added, so it owes ${$(two)}. For how well it can cover interest, look at the cash part. For what it owes at a sale, use the full balance.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ loan: r.pick([100, 200, 300, 400, 500]), rate: r.pick([0.1, 0.1, 0.05, 0.2]), span: r.pick([3, 4, 5]), value: r.step(400, 1500, 50) }), (v) => (v.rate !== 0.2 || v.span === 3) && v.value > 1.5 * v.loan * (1 + v.rate) ** v.span && v.value < 5 * v.loan && addsUp(2, v.value - v.loan * (1 + v.rate) ** v.span, v.value, -v.loan * (1 + v.rate) ** v.span)), owed = v.loan * (1 + v.rate) ** v.span, kept = v.loan * v.rate * v.span, a1 = v.value - owed, b1 = v.value - v.loan;
    return {
      kind: 'number', prompt: `A buyout firm can put ${$(v.loan)} of debt at ${pct(v.rate)} into ${name}. It can pay the interest in cash, or let it add up on the loan. The firm sells in ${v.span} years for an enterprise value of ${$(v.value)} either way. If interest adds up, the cash it does not pay stays in the bank and earns nothing. Which leaves more equity at the sale, and by how much? Leave out tax and all other cash.`,
      fields: [
        blank('pik', 'Equity if interest adds up', a1 + kept, 'usdm', { traps: [trap(a1, 'You left out the interest it did not pay. That cash is still in the company.'), trap(v.value - v.loan - kept + kept, 'You did not charge interest on interest.')] }),
        blank('cash', 'Equity if interest is paid in cash', b1, 'usdm', { traps: [trap(b1 - kept, 'The interest has been paid already, out of the company’s cash. You took it off again.'), trap(a1, 'Here the loan does not grow.')] }),
        blank('gap', 'What letting it add up costs', b1 - a1 - kept, 'usdm', { traps: [trap(owed - v.loan, 'Take off the interest it did not have to pay.'), trap(-(b1 - a1 - kept), 'It costs money, so put it as a plus.')] }),
      ],
      hints: ['Equity is enterprise value less debt plus cash. How big is the loan at the sale? How much cash was kept?', `The loan grows to ${$(owed)}, and the company keeps ${$(kept)} of cash.`],
      solution: solution(`Paying in cash leaves ${$(b1)}, which is $${n(b1 - a1 - kept, 2)}m more.`, [step('If interest adds up, the loan grows.', `${$(v.loan)} * ${n(1 + v.rate, 2)}^${v.span} = $${n(owed, 2)}m`), step('The company keeps the interest it did not pay.', `${v.span} * ${$(v.loan * v.rate)} = ${$(kept)}`), step('Equity in that case.', `${$(v.value)} - $${n(owed, 2)}m + ${$(kept)} = $${n(a1 + kept, 2)}m`), step('If interest is paid in cash, only the loan is left.', `${$(v.value)} - ${$(v.loan)} = ${$(b1)}`), step('The gap is interest on interest.', `${$(b1)} - $${n(a1 + kept, 2)}m = $${n(b1 - a1 - kept, 2)}m`)], 'Letting interest add up costs interest on interest. It pays off only if the cash you keep earns more than the loan charges.', `The loan grows to ${$(owed)}, and the company has ${$(kept)} more cash. The difference, ${$(b1 - a1 - kept)}, is interest on interest. So it only makes sense if the company needs the cash, or can earn more than ${pct(v.rate)} with it.`),
      seconds: 130,
    };
  }, ['lbo.debt']),

  drill('acct.debt/average', 'Interest on which balance?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ open: r.step(100, 600, 20), move: r.pick([-1, -1, 1]) * r.step(20, 200, 20), rate: r.pick([0.04, 0.05, 0.06, 0.08, 0.1]) }), (v) => { const c = v.open + v.move; return c >= 40 && whole(v.open * v.rate, ((v.open + c) / 2) * v.rate * 2); }), end = v.open + v.move, on = v.open * v.rate, avg = (v.open + end) / 2, half = avg * v.rate, down = v.move < 0;
      return {
        kind: 'number', prompt: `${name} starts the year owing ${$(v.open)} and ends it owing ${$(end)}. The rate is ${pct(v.rate)}. What is interest expense on the opening balance? And on the average balance?`,
        fields: [blank('open', 'On the opening balance', on, 'usdm', { traps: [trap(end * v.rate, 'That is on the closing balance.'), trap(half, 'That is on the average.')] }), blank('avg', 'On the average balance', half, 'usdm', { traps: [trap(on, 'That is on the opening balance.'), trap(end * v.rate, 'That is on the closing balance.'), trap(((end - v.open) / 2) * v.rate, 'You took half of the change. The average is halfway between the two balances.')] })],
        hints: ['The average is halfway between the start and the end.', `The average balance is ${$(avg)}.`],
        solution: solution(`${$(on)} on the opening balance and ${$(half)} on the average.`, [step('Opening balance.', `${$(v.open)} * ${pct(v.rate)} = ${$(on)}`), step('Average balance.', `(${$(v.open)} + ${$(end)}) / 2 = ${$(avg)}`), step('Interest on that.', `${$(avg)} * ${pct(v.rate)} = ${$(half)}`)], 'Average is usually closer to the truth when debt moves during the year. Opening is simpler and never goes round in circles.', `On the opening balance it is ${$(on)}. On the average, ${$(half)}. Debt went ${down ? 'down' : 'up'} during the year, so the opening balance makes interest too ${down ? 'high' : 'low'}. In a model, average is usually more exact, but it goes in a circle: interest depends on debt, and debt depends on interest.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ open: r.step(0, 300, 20), draw: r.step(40, 240, 20), at: r.pick([1, 2, 3, 6, 8, 9, 10]), rate: r.pick([0.05, 0.06, 0.08, 0.1, 0.12]) }), (v) => whole(v.open * v.rate * 10, v.draw * v.rate * ((12 - v.at) / 12) * 10, (v.draw / 2) * v.rate * 10) && v.at !== 6), months = 12 - v.at, month = ['', 'February', 'March', 'April', '', '', 'July', '', 'September', 'October', 'November'][v.at], on = v.open * v.rate, avg = (v.open + v.draw / 2) * v.rate, real = on + (v.draw * v.rate * months) / 12, closer = months === 3 ? 'Here the two are equally far off.' : `Here the ${months > 3 ? 'average' : 'opening'} balance is closer.`;
      return {
        kind: 'number', prompt: `${name} owes ${v.open ? $(v.open) : 'nothing'} on January 1. On ${month} 1 it borrows ${$(v.draw)}${v.open ? ' more' : ''}, and nothing else changes. The rate is ${pct(v.rate)}. What does a model show for interest on the opening balance, and on the average of the two year ends? And what does the company really pay for the year?`,
        fields: [
          blank('open', 'Model, opening balance', on, 'usdm', { traps: [trap((v.open + v.draw) * v.rate, 'That is on the closing balance.')] }), blank('avg', 'Model, average balance', avg, 'usdm', { traps: [trap((v.open + v.draw) * v.rate, 'That is on the closing balance.'), trap(real, 'That is the real cost. The average only looks at the two year ends.')] }),
          blank('real', 'Really paid', real, 'usdm', { traps: [trap(avg, `The average assumes the money came in half way through the year. It came in on ${month} 1.`), trap((v.open + v.draw) * v.rate, `It did not have the new money for the whole year, only from ${month}.`), trap(on + (v.draw * v.rate * v.at) / 12, 'Those are the months before it borrowed. Count the months after.')] }),
        ],
        hints: ['A model only sees the balance on January 1 and on December 31.', `The company had the new money for ${many(months, 'month')}.`],
        solution: solution(`${$(on)} and ${$(avg)} in the model, and ${$(real)} in real life.`, [step('Opening balance.', `${$(v.open)} * ${pct(v.rate)} = ${$(on)}`), step('Average of the two year ends.', `(${$(v.open)} + ${$(v.open + v.draw)}) / 2 * ${pct(v.rate)} = ${$(avg)}`), step(`The new money was there for ${many(months, 'month')}.`, `${$(on)} + ${$(v.draw)} * ${pct(v.rate)} * ${months} / 12 = ${$(real)}`)], 'The average assumes everything happens half way through the year. Check when the money really moved.', `The average gives ${$(avg)}, as if the loan came in mid-year. It came in on ${month} 1, so the company really pays ${$(real)}. ${closer} For a big loan on a known date, I would work out the months.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ avg: r.step(100, 500, 20), half: r.step(10, 60, 5), rate: r.pick([0.05, 0.08, 0.1, 0.12, 0.125]) }), (v) => whole(v.avg * v.rate) && v.half <= 0.25 * v.avg), interest = v.avg * v.rate, open = v.avg + v.half, end = v.avg - v.half, flow = 2 * v.half + interest, first = open * v.rate, end1 = open - (flow - first), second = ((open + end1) / 2) * v.rate;
    return {
      kind: 'number', prompt: `${name} owes ${$(open)} at the start of the year, at ${pct(v.rate)}. It makes ${$(flow)} of cash before interest, spread evenly over the year, and uses all that is left after interest to pay down the loan. The model charges interest on the average balance. What is interest, and what does it owe at the end? Leave out tax.`,
      fields: [
        blank('interest', 'Interest expense', interest, 'usdm', { decimals: 1, traps: [trap(first, 'That is on the opening balance. The loan goes down during the year.'), trap((open - flow / 2) * v.rate, 'You used all the cash to pay down the loan. Some of it goes to interest.')] }),
        blank('end', 'Owed at the end', end, 'usdm', { decimals: 1, traps: [trap(open - flow, 'Interest has to be paid first. Only the rest pays down the loan.'), trap(end1, 'That is with interest on the opening balance.')] }),
      ],
      hints: ['Start with a guess: interest on the opening balance. Work out what it would owe at the end, then try again with the average.', `The first guess is ${$(first, 1)}, which leaves ${$(end1, 1)} owed at the end. Now use the average of ${$(open)} and that.`],
      solution: solution(`Interest is ${$(interest)}, and it owes ${$(end)}.`, [
        step('Guess with the opening balance.', `${$(open)} * ${pct(v.rate)} = ${$(first, 1)}`), step('That leaves this much owed at the end.', `${$(open)} - (${$(flow)} - ${$(first, 1)}) = ${$(end1, 1)}`), step('Try again with the average.', `(${$(open)} + ${$(end1, 1)}) / 2 * ${pct(v.rate)} = ${$(second, 1)}`), step(`One more round lands on ${$(interest)}. Check it: it pays down what is left after interest.`, `${$(open)} - (${$(flow)} - ${$(interest)}) = ${$(end)}`), step('The average of the two, times the rate, gives the same interest.', `(${$(open)} + ${$(end)}) / 2 * ${pct(v.rate)} = ${$(interest)}`),
      ], 'Interest on the average balance goes in a circle, and a few rounds settle it. That is what a spreadsheet does when it iterates.', `Interest depends on the closing balance, and the closing balance depends on interest. I guess with the opening balance, ${$(first, 1)}, and go round until it stops moving, at ${$(interest)}. In Excel that needs iterative calculation, or a switch to the opening balance, because one error can spread round the loop.`),
      seconds: 140,
    };
  }),

  drill('acct.debt/lease-test', 'Rented, or really bought?', [1, 2, 3], (rng, level) => {
    if (level < 3) {
      const cards = deal(rng, level === 1 ? LEASES.filter((_, i) => PLAIN.has(i)) : LEASES, level === 1 ? { ...rng.pick([{ fin: 3, op: 2 }, { fin: 2, op: 3 }, { fin: 3, op: 3 }]) } : { ...rng.pick([{ fin: 4, op: 4 }, { fin: 3, op: 5 }, { fin: 4, op: 3 }]) });
      return {
        kind: 'sort', prompt: rng.pick(['Finance lease or operating lease, under US rules?', 'You are reading a list of leases. Which ones are really purchases paid for over time?', 'Sort these leases under US GAAP. A finance lease is one that is really a purchase.']), bins: [{ id: 'fin', label: 'Finance lease' }, { id: 'op', label: 'Operating lease' }], cards,
        hints: ['Who ends up with the thing, or with most of what it is worth?', 'One yes is enough: it becomes yours, you are sure to buy it, you use most of its life, you pay for nearly all of its value, or nobody else could use it.'],
        solution: solution('If the renter uses up most of the thing, or ends up owning it, it is a finance lease.', cardSteps(cards), 'There are five tests, and one yes makes it a finance lease. Many companies use 75% of the life and 90% of the value as their marks.', 'I ask if the lease is really a purchase. It is if ownership passes, if there is an option they are sure to use, if it covers most of the asset’s life or nearly all of its value, or if nobody else could use the asset. Finance leases count as debt. Rent on operating leases stays in operating costs.'),
        seconds: level === 1 ? 50 : 80,
      };
    }
    const [thing, last] = rng.pick([['a plane', 'Airlines'], ['a ship', 'Shipping'], ['a fleet of MRI scanners', 'Diagnostics'], ['a set of printing presses', 'Packaging'], ['a fleet of cranes', 'Construction']]), name = named(rng, last), met = rng.pick(['value', 'life', 'none', 'none', 'value', 'option'] as const);
    const v = draw(rng, (r) => { const life = r.pick([10, 12, 15, 20, 25]), term = Math.round(life * (met === 'life' ? r.step(0.78, 0.9, 0.02) : r.step(0.5, 0.7, 0.02))), rate = r.pick([0.05, 0.06, 0.08, 0.1]), factor = annuity(1, rate, term), pay = r.step(2, 20, 1), share = met === 'value' ? r.step(0.91, 0.97, 0.01) : r.step(0.7, 0.86, 0.01); return { life, term, rate, factor, pay, worth: Math.round((pay * factor) / share) }; }, (v) => { const life = v.term / v.life, share = (v.pay * Math.round(v.factor * 100)) / 100 / v.worth; return (met === 'life' ? life >= 0.77 && life <= 0.92 : life >= 0.45 && life <= 0.71) && (met === 'value' ? share >= 0.91 && share <= 0.98 : share >= 0.6 && share <= 0.87) && v.worth >= 15; });
    const factor = Math.round(v.factor * 100) / 100, today = v.pay * factor, share = today / v.worth, life = v.term / v.life, end = met === 'option' ? 'It can buy the asset for $1.' : rng.pick(['It can buy the asset for what it is worth then.', 'The asset goes back to the owner.', 'It can stay on at the going rent.']);
    const say = { life: `Finance lease. It covers ${pct(life, 0)} of the asset’s life.`, value: `Finance lease. The payments are worth ${pct(share, 0)} of the asset.`, option: 'Finance lease. It is sure to buy the asset at the end.', none: 'Operating lease. It passes none of the tests.' }, why = { life: `The lease covers ${v.term} of ${v.life} years, or ${pct(life, 0)}. The mark is 75%.`, value: `The payments are worth ${$(today)} today, ${pct(share, 0)} of ${$(v.worth)}. The mark is 90%.`, option: met === 'option' ? 'It can buy the asset for $1, so it is sure to.' : 'Nothing at the end is a bargain, so nobody can be sure it will buy or stay.', none: met === 'none' ? 'Every test comes out below its mark.' : 'One of the tests is met, and one is enough.' };
    return {
      kind: 'choice', prompt: `${name} leases ${thing}. Use 75% of its life and 90% of its value as the marks. Is it a finance lease or an operating lease, and why?`,
      show: [facts([fact('Length of the lease', v.term, 'years', 0), fact('How long the asset lasts', v.life, 'years', 0), fact('What the asset is worth today', v.worth, 'usdm', 0), fact('Payment at the end of each year', v.pay, 'usdm', 0), fact(`$1 a year for ${v.term} years at ${pct(v.rate)}, in today’s money`, ps(factor)), fact('At the end', end), fact('Who else could use it', 'many firms')])],
      options: options(say[met], why[met], (['life', 'value', 'option', 'none'] as const).filter((k) => k !== met).map((k) => [say[k], why[k]])),
      hints: ['Work through the tests one at a time: the end of the lease, its length, and what the payments are worth.', `The payments are worth ${v.pay} times ${ps(factor)} in millions.`],
      solution: solution(say[met], [step('Length against life.', `${v.term} / ${v.life} = ${pct(life, 0)}`), step('What the payments are worth today.', `${$(v.pay)} * ${n(factor, 2)} = ${$(today)}`), step('Payments against value.', `${$(today)} / ${$(v.worth)} = ${pct(share, 0)}`), step(`At the end: ${end.charAt(0).toLowerCase()}${end.slice(1)} ${met === 'option' ? 'It is sure to use that, so it will own the asset.' : 'That is no bargain.'}`)], 'Check ownership, a bargain option, most of the life, nearly all of the value, and special use. One yes is enough.', `The lease covers ${pct(life, 0)} of the life, and the payments are worth ${pct(share, 0)} of the asset. ${met === 'none' ? 'Neither reaches its mark and nothing at the end is a bargain, so it is an operating lease, and the rent stays in EBITDA.' : `${met === 'option' ? 'It is sure to buy the asset for $1' : met === 'life' ? 'The length is over 75%' : 'The value is over 90%'}, and one yes is enough, so it is a finance lease. It counts as debt, and the cost shows up as depreciation and interest.`}`),
      seconds: 100,
    };
  }),

  drill('acct.debt/lease-ebitda', 'What leases do to a multiple', [2, 3], (rng, level) => {
    if (level === 2) {
      const name = named(rng, 'Stores'), v = draw(rng, (r) => { const span = r.pick([5, 8, 10]), rate = r.pick([0.05, 0.06, 0.08]), liability = r.step(100, 500, 20); return { span, rate, liability, rent: Math.round(liability / annuity(1, rate, span)), before: r.step(80, 300, 10) }; }, (v) => whole(v.liability / v.span, v.liability * v.rate) && v.before >= 1.6 * v.rent && v.before <= 5 * v.rent && v.liability / v.span + v.liability * v.rate > v.rent + 1), dep = v.liability / v.span, interest = v.liability * v.rate, d = dep + interest - v.rent;
      return {
        kind: 'number', prompt: `${name} makes ${$(v.before)} a year before the cost of its stores. It leases them for ${$(v.rent)} a year. Under operating leases, that is rent. If the same contracts were finance leases, year 1 would show ${$(dep)} of depreciation and ${$(interest)} of interest instead. What are EBITDA and profit before tax each way?`,
        fields: [
          blank('op', 'EBITDA, operating leases', v.before - v.rent, 'usdm', { decimals: 0, traps: [trap(v.before, 'Rent on an operating lease is an operating cost, so it comes off before EBITDA.')] }), blank('fin', 'EBITDA, finance leases', v.before, 'usdm', { decimals: 0, traps: [trap(v.before - v.rent, 'There is no rent now. The cost is depreciation and interest, and both sit below EBITDA.'), trap(v.before - dep, 'EBITDA is before depreciation.'), trap(v.before - interest, 'EBITDA is before interest.')] }),
          blank('pop', 'Profit before tax, operating leases', v.before - v.rent, 'usdm', { decimals: 0, traps: [trap(v.before, 'Take off the rent.')] }), blank('pfin', 'Profit before tax, finance leases', v.before - dep - interest, 'usdm', { decimals: 0, traps: [trap(v.before - dep, 'Interest comes off too.'), trap(v.before - interest, 'Depreciation comes off too.'), trap(v.before - v.rent - dep - interest, 'There is no rent any more. Depreciation and interest take its place.')] }),
        ],
        hints: ['Where does rent sit on the income statement? Where do depreciation and interest sit?', 'Rent is above EBITDA. Depreciation and interest are below it.'],
        solution: solution(`EBITDA is ${$(v.before - v.rent)} or ${$(v.before)}. Profit before tax is ${$(v.before - v.rent)} or ${$(v.before - dep - interest)}.`, [step('Operating lease: rent is an operating cost.', `${$(v.before)} - ${$(v.rent)} = ${$(v.before - v.rent)}`), step(`Finance lease: no rent, so EBITDA is ${$(v.rent)} higher.`), step('Depreciation and interest come off further down.', `${$(v.before)} - ${$(dep)} - ${$(interest)} = ${$(v.before - dep - interest)}`)], 'A finance lease lifts EBITDA by the whole rent, and adds debt. The company and its stores are the same.', `Same stores, same cash. As operating leases the rent is in EBITDA, which is ${$(v.before - v.rent)}. As finance leases EBITDA is ${$(v.before)}, because the cost moves down to depreciation and interest. In year 1 those come to ${$(d)} more than the rent, because interest is highest at the start. And the lease then counts as debt, so enterprise value goes up too.`),
        seconds: 100,
      };
    }
    const [one, two] = rng.pick([['Aldermere Grocers', 'Medbourne Grocers'], ['Dunreath Shoes', 'Ibis Shoes'], ['Harlow Gyms', 'Yarrow Gyms'], ['Juneberry Kitchens', 'Tannersby Kitchens']]), v = draw(rng, (r) => ({ before: r.step(120, 400, 10), rent: r.step(30, 160, 10), lease: r.pick([5, 6, 7, 8]), multiple: r.step(7, 11, 0.5), rival: r.step(100, 400, 10) }), (v) => { const ev = v.before * v.multiple - v.rent * v.lease; return whole(ev, v.rival * v.multiple, (ev / (v.before - v.rent)) * 4) && v.rent >= 0.25 * v.before && v.rent <= 0.55 * v.before && ev / (v.before - v.rent) >= v.multiple + 0.7; }), ev = v.before * v.multiple - v.rent * v.lease, liability = v.rent * v.lease, seen = ev / (v.before - v.rent);
    return {
      kind: 'number', prompt: `${one} rents all of its sites. ${two} owns its sites, and paid for them with debt. Work out enterprise value over EBITDA for both. Then put ${one} on the same basis: count its leases as debt, and use profit before rent.`,
      show: [{ type: 'table', head: ['$ in millions', one, two], rows: [['Profit before rent and D&A', v.before, v.rival], ['Rent on operating leases', v.rent, 0], ['Enterprise value, leases left out', ev, v.rival * v.multiple], ['Operating lease liability', liability, 0]], decimals: 0 }],
      fields: [
        blank('seen', `${one}: value over EBITDA`, seen, 'x', { decimals: 2, traps: [trap(ev / v.before, 'EBITDA is after rent on operating leases. Take the rent off.')] }), blank('two', `${two}: value over EBITDA`, v.multiple, 'x'),
        blank('same', `${one}: with leases as debt`, v.multiple, 'x', { traps: [trap(ev / v.before, 'You took the rent out of the costs and left the leases out of the value. Do both.'), trap((ev + liability) / (v.before - v.rent), 'You added the leases to the value and left the rent in the costs. Do both.'), trap(seen, 'That is where we started.')] }),
      ],
      hints: ['If you count the lease as debt, leave its rent out of the costs, the same way EBITDA leaves out interest.', `Value with leases is ${$(ev + liability)}. Profit before rent is ${$(v.before)}.`],
      solution: solution(`${times(seen, 1)} against ${times(v.multiple)}. On the same basis both are ${times(v.multiple)}.`, [step(`${one} as reported.`, `${$(ev)} / (${$(v.before)} - ${$(v.rent)}) = ${times(seen, 2)}`), step(`${two} has no rent.`, `${$(v.rival * v.multiple)} / ${$(v.rival)} = ${times(v.multiple)}`), step(`Add the leases to the value of ${one}, and leave rent out of its costs.`, `(${$(ev)} + ${$(liability)}) / ${$(v.before)} = ${times(v.multiple)}`)], 'Count leases on both sides or on neither: lease debt with profit before rent, or no lease debt with profit after rent.', `As reported ${one} trades at ${times(seen, 1)} and ${two} at ${times(v.multiple)}, so it looks more expensive. But one rents and the other borrowed to buy. With leases counted as debt and rent left out of costs, both are at ${times(v.multiple)}. That version of EBITDA is called EBITDAR.`),
      seconds: 120,
    };
  }),
];
