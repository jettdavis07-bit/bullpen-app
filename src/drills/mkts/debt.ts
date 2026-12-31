/** Raising debt: a loan or a bond, which product fits, what it costs to leave early, what a loan really costs, fixed or floating, and what a bank risks when it promises the money. */
import { rateChange, swapFlows } from '~/finance/credit/rates';
import { a as an, companyName, drill, many, n, pct, ps, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { allIn, ask, blank, cardSteps, deal, draw, fine, move, mx, usd, whole, type Card } from './_kit';

/** What a loan and a bond of a company below investment grade usually look like. */
const TERMS: Card[] = [
  ['Its interest goes up and down with the market', 'loan', 'Most loans pay a base rate plus a margin.'],
  ['The company can repay it at almost any time for little or nothing', 'loan', 'That is worth a lot to a company that wants to pay its debt down fast.'],
  ['It has first claim on the company’s assets', 'loan', 'Lenders accept a lower rate because they are paid first.'],
  ['The company can draw it, repay it and draw it again', 'loan', 'That is a credit line, which is a kind of loan.'],
  ['Its lenders test debt to EBITDA every quarter', 'loan', 'Banks like to know early. Bondholders usually only test when the company wants to do something.'],
  ['A part of it is repaid every year', 'loan', 'Loans are often paid down on the way. A bond usually falls due in one piece.'],
  ['Two banks own all of it, and the company can call them when it needs a change', 'loan', 'With a few lenders you can talk. With hundreds of bondholders you need a vote.'],
  ['It pays the same 8.5% every year until it falls due', 'bond', 'Most bonds have a fixed coupon.'],
  ['Repaying it in the first three years is impossible or very expensive', 'bond', 'Its buyers wanted that income for years, so they are paid for losing it.'],
  ['All of it falls due on one day, eight years from now', 'bond', 'Nothing has to be repaid before that.'],
  ['Hundreds of funds, insurers and pension plans own a small piece each', 'bond', 'It was cut into pieces of $1,000 and sold to many investors.'],
  ['It has no claim on any building or machine', 'bond', 'Many bonds are unsecured, so they stand behind the loans. That is one reason why they pay more.'],
  ['Its price is quoted every day, and anybody at a large fund can buy some', 'bond', 'Bonds are made to be traded. Loans that banks have sold to funds trade as well, but a loan that the banks keep does not.'],
];

/** Somebody needs money, and one product fits. */
interface Need { product: string; easy: string; hard: string; why: string }
const NEEDS: Need[] = [
  { product: 'Credit line', easy: 'A toy store needs cash from August to December, every year', hard: 'It buys its goods in summer, sells them in December, and owes nothing in January', why: 'It is drawn when the cash is needed and repaid when it comes back, so the store pays interest for five months.' },
  { product: 'Term loan', easy: 'A fund buys a company and wants to repay debt every year as cash comes in', hard: 'The owners expect a lot of spare cash and want to be nearly free of debt in five years', why: 'It can be repaid early without a premium, or with a small one.' },
  { product: 'High-yield bond', easy: 'A company below investment grade wants the same interest rate for eight years', hard: 'Earnings are steady but not growing, and the finance chief never wants to think about rates before 2034', why: 'The rate is fixed, and only interest has to be paid until the end.' },
  { product: 'Mezzanine loan', easy: 'A buyout needs more debt than the banks will lend, and accepts a high rate for the last part', hard: 'The banks stop at 4x EBITDA, and the fund is still $30m short and does not want to put in more of its own money', why: 'It stands behind the banks and is paid for that with a high rate, and often a small part of the company.' },
  { product: 'Convertible bond', easy: 'A young listed company wants to pay little interest, and offers its shares if the stock does well', hard: 'It burns cash, has a stock that swings a lot, and can hardly pay 2% a year', why: 'Investors accept a low coupon in return for the right to shares.' },
  { product: 'Bridge loan', easy: 'A buyer has to pay for a company next month and will sell a bond later', hard: 'The contract is signed, the seller wants proof of the money, and the bond market is closed until September', why: 'It is there on the day and is replaced as soon as the real financing is done.' },
  { product: 'Commercial paper', easy: 'A very strong company needs $200m for sixty days', hard: 'Rated A, it pays its suppliers two months before its customers pay, and wants to borrow from investors without asking a bank', why: 'Only strong companies can borrow for weeks without a bank, and it is cheap for them.' },
  { product: 'Sale and leaseback', easy: 'A chain of clinics owns its buildings, needs cash, and wants to stay in them', hard: 'Its land is worth more than its business, and it does not want to move', why: 'It sells the buildings and rents them back, so it has the cash and keeps the rooms.' },
  { product: 'Project finance', easy: 'A solar farm will sell its power under a twenty-year contract, and that income alone repays the loan', hard: 'The parent does not want to be liable if this one plant fails', why: 'Lenders look to the project and its contract, and have no claim on the parent.' },
  { product: 'Equipment loan', easy: 'A trucking company buys forty new trucks', hard: 'If the borrower stops paying, the lender picks up forty trucks and sells them', why: 'Each truck can be taken back and sold, so the rate is low.' },
];

export const drills: Drill[] = [
  drill('mkts.debt/loan-or-bond', 'Loan or bond?', [1], (rng) => {
    const name = companyName(rng), cards = deal(rng, TERMS, { loan: 3, bond: 3 });
    return {
      kind: 'sort', prompt: `${name} is below investment grade and can take a loan from banks or sell a high-yield bond. Which of the two does each line usually describe?`,
      bins: [{ id: 'loan', label: 'A loan' }, { id: 'bond', label: 'A bond' }], cards,
      hints: ['A loan is flexible and close to the bank. A bond is fixed and sold to many people.', 'Floating, early repayment, first claim, tests: loan. Fixed, one date, a premium for leaving: bond.'],
      solution: solution('A loan is cheaper, floats and is easy to leave. A bond is fixed, longer, and expensive to leave.', cardSteps(cards), 'Take the loan if you want to repay soon. Take the bond if you want to be left alone for years.', 'A loan usually costs less, because it is first in line, and the company can repay it when it likes. In return the rate moves, and the bank watches closely. A bond has a fixed rate and nothing to repay for perhaps eight years, but it costs more and leaving early is expensive. So I would ask how long the company wants the money.'),
      seconds: 50,
    };
  }),

  drill('mkts.debt/product', 'Which money fits?', [1, 2], (rng, level) => {
    const name = companyName(rng), picks = rng.some(NEEDS, level === 1 ? 5 : 7), used = picks.slice(0, level === 1 ? 4 : 5);
    return {
      kind: 'match', prompt: level === 1 ? `Your group at the bank helps ${name} and others to borrow. Which product fits each of these?` : `A banker describes ${used.length === 5 ? 'five' : 'four'} clients of the group that also covers ${name}, and never says what they should use. Which product does each one need?`,
      pairs: used.map((x) => ({ left: level === 1 ? x.easy : x.hard, right: x.product })), extra: picks.slice(used.length).map((x) => x.product),
      hints: ['Ask three things: for how long, repaid from what, and what does the lender get if it goes wrong?', `One of them does not fit anybody: ${picks[picks.length - 1].product.toLowerCase()}.`],
      solution: solution('Match the length of the money to the need, and look at what repays it.', used.map((x) => step(`**${x.product}.** ${level === 1 ? x.easy : x.hard}. ${x.why}`)), 'Short need, short money. Long asset, long money. The riskier the lender’s place, the higher the rate.', 'I ask how long the money is needed, where the money to repay it comes from, and what stands behind it. A need that comes and goes calls for a credit line. A building or a truck can carry its own loan. When the banks stop, somebody else will lend behind them for a higher rate.'),
      seconds: level === 1 ? 55 : 80,
    };
  }),

  drill('mkts.debt/leave-early', 'What does leaving early cost?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => { const loan = r.pick([0.08, 0.085, 0.09, 0.095, 0.1]); return { size: r.step(100, 500, 50), loan, bond: roundTo(loan - r.pick([0.005, 0.01, 0.015, 0.02]), 4), leaveLoan: r.pick([0, 0.01]), leaveBond: r.pick([0.03, 0.04, 0.045, 0.05, 0.06]), years: r.pick([1, 2, 3, 4, 5]) }; },
        (v) => { const even = (v.leaveBond - v.leaveLoan) / (v.loan - v.bond), a = v.size * (v.loan * v.years + v.leaveLoan), b = v.size * (v.bond * v.years + v.leaveBond); return whole(even * 2, a * 2, b * 2, v.size * v.leaveBond * 2, v.size * v.loan * 2, v.size * v.bond * 2) && even > 1 && even <= 6 && Math.abs(a - b) >= 0.005 * v.size; });
      const a = v.size * v.loan * v.years, b = v.size * v.bond * v.years, outA = v.size * v.leaveLoan, outB = v.size * v.leaveBond, better = a + outA < b + outB, even = (v.leaveBond - v.leaveLoan) / (v.loan - v.bond), time = many(v.years, 'year');
      return {
        kind: 'grid', unit: 'usdm', decimals: 1, prompt: `${name} needs ${usd(v.size)} and expects to repay it early, after ${time}, when the company is sold. Lender A charges ${fine(v.loan)} a year and ${v.leaveLoan ? `${fine(v.leaveLoan)} of the loan` : 'nothing'} for repaying early. Lender B charges ${fine(v.bond)} a year and ${fine(v.leaveBond)} of the loan for repaying early. Which one is cheaper?`,
        head: ['$ in millions', 'Lender A', 'Lender B'],
        rows: [
          { label: v.years === 1 ? 'Interest for the year' : `Interest over ${time}`, cells: [ask(a, 'usdm', { decimals: 1, traps: [trap(v.size * v.loan, `That is one year. It runs for ${time}.`)] }), ask(b, 'usdm', { decimals: 1, traps: [trap(v.size * v.bond, `That is one year. It runs for ${time}.`)] })] },
          { label: 'Premium for repaying early', cells: [outA ? ask(outA, 'usdm', { decimals: 1 }) : 0, ask(outB, 'usdm', { decimals: 1, traps: [trap(outB * v.years, 'The premium is paid once.')] })] },
          { label: 'In all', total: true, cells: [ask(a + outA, 'usdm', { decimals: 1 }), ask(b + outB, 'usdm', { decimals: 1 })] },
        ],
        hints: ['The interest comes every year, and the premium once.', `Lender B saves ${fine(roundTo(v.loan - v.bond, 4))} a year and costs ${fine(roundTo(v.leaveBond - v.leaveLoan, 4))} more at the end.`],
        solution: solution(`Lender ${better ? 'A' : 'B'} is cheaper by ${usd(Math.abs(a + outA - b - outB))}.`, [
          step('Lender A.', `${usd(v.size)} * ${fine(v.loan)} * ${v.years}${outA ? ` + ${usd(v.size)} * ${fine(v.leaveLoan)}` : ''} = ${usd(a + outA)}`), step('Lender B.', `${usd(v.size)} * ${fine(v.bond)} * ${v.years} + ${usd(v.size)} * ${fine(v.leaveBond)} = ${usd(b + outB)}`),
          step(`After how many years are they the same? Divide the ${v.leaveLoan ? 'difference in premiums' : 'premium'} by what B saves a year.`, `${v.leaveLoan ? `(${fine(v.leaveBond)} - ${fine(v.leaveLoan)})` : fine(v.leaveBond)} // (${fine(v.loan)} - ${fine(v.bond)}) = ${many(even, 'year')}`),
        ], 'A lower rate only pays if you stay long enough to earn back the premium.', `Over ${time} A costs ${usd(a + outA)} and B ${usd(b + outB)}, so I would take ${better ? 'A' : 'B'}. B saves ${fine(roundTo(v.loan - v.bond, 4))} a year, so it needs ${many(even, 'year')} to make up for its premium. ${better ? 'If the sale takes longer than planned, that could change.' : 'If the company is sold sooner than planned, that could change.'}`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const old = r.pick([0.08, 0.085, 0.09, 0.095, 0.1, 0.105, 0.11]); return { size: r.step(100, 600, 50), old, next: roundTo(old - r.pick([0.01, 0.015, 0.02, 0.025, 0.03]), 4), out: roundTo(old / r.pick([2, 4]), 5), fees: r.pick([0.01, 0.015, 0.02]), left: r.pick([3, 4, 5]) }; },
      (v) => { const once = v.size * (v.out + v.fees), a = v.size * (v.old - v.next); return whole(once * 10, a * 2, (once / a) * 10, (a * v.left - once) * 10, v.size * v.out * 10) && Math.abs(a * v.left - once) >= 1 && once / a >= 1; });
    const premium = v.size * v.out, fees = v.size * v.fees, once = premium + fees, a = v.size * (v.old - v.next), gain = a * v.left - once, yes = gain > 0, back = many(roundTo(once / a, 1), 'year');
    return {
      kind: 'number', prompt: `${name} has ${an(usd(v.size))} bond at ${fine(v.old)} that runs for ${n(v.left)} more years. It may repay it now for a premium of ${fine(v.out)}. A new bond would cost ${fine(v.next)}, and ${fine(v.fees)} in fees. Should it switch? Leave out taxes, and count a dollar the same in every year. Put a minus in front of a loss.`,
      fields: [
        blank('once', 'Paid once to switch', once, 'usdm', { decimals: 1, traps: [trap(premium, 'The new bond has fees as well.'), trap(fees, 'Leaving the old bond costs a premium as well.')] }),
        blank('year', 'Interest saved a year', a, 'usdm', { decimals: 1 }),
        blank('back', 'Years until it has paid for itself', once / a, 'num', { decimals: 1, traps: [trap(a / once, 'That is upside down. How many years of savings make up for what it costs?')] }),
        blank('gain', `Ahead after ${n(v.left)} years`, gain, 'usdm', { decimals: 1, traps: [trap(a * v.left, `Take off the ${usd(once)} it costs to switch.`), trap(-gain, 'The size is right. Check whether it comes out ahead or behind.')] }),
      ],
      hints: ['Put what is paid once on one side and what is saved every year on the other.', `Switching costs ${fine(v.out)} and ${fine(v.fees)} of ${usd(v.size)}, and saves ${fine(roundTo(v.old - v.next, 4))} a year.`],
      solution: solution(yes ? `Yes. It pays for itself in ${back} and leaves the company ${usd(gain)} ahead.` : `No. It would take ${back} to pay for itself, and the old bond runs for only ${n(v.left)}.`, [
        step('What it costs once.', `${usd(v.size)} * (${fine(v.out)} + ${fine(v.fees)}) = ${usd(once)}`), step('What it saves a year.', `${usd(v.size)} * (${fine(v.old)} - ${fine(v.next)}) = ${usd(a)}`), step('Years until the two are the same.', `${usd(once)} // ${usd(a)} = ${n(roundTo(once / a, 1), 1)}`),
        step('Over the time that the old bond had left.', `${v.left} * ${usd(a)} - ${usd(once)} = ${usd(gain)}`),
      ], 'Refinancing pays when the yearly saving makes up for the premium and the fees before the old debt would have ended.', `Switching costs ${usd(once)} once and saves ${usd(a)} a year, so it pays for itself in ${back}. The old bond has ${n(v.left)} years left, so the company comes out ${yes ? 'ahead' : 'behind'} by ${usd(Math.abs(gain))}. ${yes ? 'It also gets more time to repay, which may matter more than the money.' : 'It might still do it to get more time, if the old bond falls due at a bad moment.'}`),
      seconds: 150,
    };
  }),

  drill('mkts.debt/all-in', 'What does the loan really cost?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ size: r.step(100, 800, 50), base: r.step(3, 5.5, 0.25) / 100, margin: r.step(2.5, 6.5, 0.25) / 100, price: r.pick([95, 96, 97, 98, 99]), life: 4 }), (v) => whole(v.size * (v.base + v.margin) * 10, (v.size * (100 - v.price)) / 100));
      const t = allIn(v), gets = (v.size * v.price) / 100;
      return {
        kind: 'number', prompt: `${name} takes ${an(usd(v.size))} loan. It pays the base rate, which is ${fine(v.base)}, plus ${fine(v.margin)}. Lenders pay ${ps(v.price)} for every $100 of it, and the company owes the full amount. People in the market spread that discount over four years. How much does the company get, what is its interest rate, and what do the lenders earn a year?`,
        fields: [
          blank('gets', 'The company gets', gets, 'usdm', { traps: [trap(v.size, `Lenders pay only ${ps(v.price)} for each $100.`)] }),
          blank('rate', 'Interest rate it pays', t.interest, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(v.margin, 'Add the base rate.')] }),
          blank('all', 'What the lenders earn a year', t.total, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(t.interest, 'They also paid less than they get back.'), trap(t.interest + (100 - v.price) / 100, 'They earn the discount over the life of the loan. Spread it over four years.'), trap(t.interest - t.spread, 'Paying less than $100 helps the lenders, so it adds to what they earn.')] }),
        ],
        hints: ['Two parts: the interest, and what the lenders gain because they paid less than $100.', `They paid ${ps(v.price)} and get $100 back. That is ${n(100 - v.price)}% over four years.`],
        solution: solution(`The company gets ${usd(gets)} and pays ${fine(t.interest)}. The lenders earn about ${fine(t.total)}.`, [
          step('What comes in.', `${usd(v.size)} * ${v.price}% = ${usd(gets)}`), step('The interest rate.', `${fine(v.base)} + ${fine(v.margin)} = ${fine(t.interest)}`), step('The discount, spread over four years.', `(100% - ${v.price}%) // 4 = ${fine(t.spread)}`), step('Both together.', `${fine(t.interest)} + ${fine(t.spread)} = ${fine(t.total)}`),
        ], 'A discount is interest paid up front. On loans, one point of discount counts as a quarter of a point a year.', `The base rate and the margin make ${fine(t.interest)}. The lenders pay ${ps(v.price)}, so they gain another ${many(100 - v.price, 'point')}, or about ${fine(t.spread)} a year over four years. So they earn about ${fine(t.total)}. Loans often run for seven years, but people count on four, because most are repaid early.`),
        seconds: 85,
      };
    }
    const v = draw(rng, (r) => ({ size: r.step(100, 800, 50), base: r.step(0.25, 1.75, 0.25) / 100, floor: r.pick([0.0075, 0.01, 0.015, 0.02]), margin: r.step(3.5, 7, 0.25) / 100, price: r.pick([95, 96, 97, 98, 99]), fee: r.pick([0.01, 0.015, 0.02]), life: 4 }), (v) => v.base < v.floor && whole(v.size * (v.floor + v.margin) * 10, (v.size * (100 - v.price)) / 100, v.size * v.fee * 2) && whole(((v.price / 100 - v.fee) * 100) * 2));
    const t = allIn(v), gets = v.size * (v.price / 100 - v.fee), bill = v.size * t.interest, cost = t.total + v.fee / v.life;
    return {
      kind: 'number', prompt: `${name} takes ${an(usd(v.size))} loan. It pays the base rate plus ${fine(v.margin)}. The base rate is ${fine(v.base)}, and the contract says that it counts as at least ${fine(v.floor)}. Lenders pay ${ps(v.price)} for every $100, and the bank that arranges it keeps ${fine(v.fee)} of the loan. Spread what is paid once over four years. How much cash does the company end up with, what is a year of interest, and what does the loan cost it a year, all in?`,
      fields: [
        blank('gets', 'Cash in the company’s account', gets, 'usdm', { decimals: 1, traps: [trap((v.size * v.price) / 100, `The bank keeps ${fine(v.fee)} as well.`), trap(v.size, 'Take off the discount and the bank’s fee.')] }),
        blank('bill', 'Interest in the first year', bill, 'usdm', { decimals: 1, within: { abs: 0.06 }, traps: [trap(v.size * (v.base + v.margin), `The base rate counts as at least ${fine(v.floor)}.`), trap((bill * v.price) / 100, 'Interest is paid on the full amount of the loan.')] }),
        blank('all', 'Cost a year, all in', cost, 'pct', { decimals: 2, within: { abs: 0.0003 }, traps: [trap(t.total, 'The company also pays the bank’s fee.'), trap(v.base + v.margin + t.spread + v.fee / 4, `The base rate counts as at least ${fine(v.floor)}.`), trap(t.interest, 'Add the discount and the fee, each spread over four years.')] }),
      ],
      hints: ['Three parts: the interest with the higher base rate, the discount, and the fee.', `The base rate that counts is ${fine(v.floor)}. The discount and the fee are ${n(100 - v.price + v.fee * 100, 1)}% together, over four years.`],
      solution: solution(`It gets ${usd(gets)}, pays ${usd(bill)} of interest a year, and the loan costs it about ${fine(cost)} a year.`, [
        step('Cash that arrives.', `${usd(v.size)} * (${v.price}% - ${fine(v.fee)}) = ${usd(gets)}`), step(`The base rate is below ${fine(v.floor)}, so ${fine(v.floor)} counts.`, `${usd(v.size)} * (${fine(v.floor)} + ${fine(v.margin)}) = ${usd(bill)}`), step('What is paid once, spread over four years.', `(100% - ${v.price}% + ${fine(v.fee)}) // 4 = ${pct(cost - t.interest, 3)}`),
        step('All in.', `${fine(t.interest)} + ${pct(cost - t.interest, 3)} = ${pct(cost, 3)}`),
      ], 'All-in cost: the higher of base rate and floor, plus the margin, plus what is paid once over four years.', `The floor counts, so the rate is ${fine(t.interest)}, or ${usd(bill)} a year. The company gets ${usd(gets)} for ${an(usd(v.size))} loan, and that gap over four years adds about ${fine(roundTo(cost - t.interest, 4))}. So it costs roughly ${pct(cost, 1)} a year. When I compare two offers, I look at that number, because a low margin can hide a low price.`),
      seconds: 160,
    };
  }),

  drill('mkts.debt/float', 'When rates move', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ float: r.step(100, 900, 50), fixed: r.step(100, 600, 50), up: r.pick([0.0025, 0.005, 0.0075, 0.01, 0.015, 0.02]) * (r.chance(0.7) ? 1 : -1), free: r.step(8, 60, 1) }), (v) => whole(v.float * v.up * 4) && v.free + -v.float * v.up > 1 && Math.abs(v.float * v.up) >= 0.5);
      const m = rateChange({ floating: v.float, margin: 0.04, fixed: v.fixed, fixedRate: 0.08 }, [0.04, 0.04 + v.up]), more = m.rows[1]!.change, rises = v.up > 0;
      return {
        kind: 'number', prompt: `${name} owes ${usd(v.float)} on a loan whose interest follows the base rate, and ${usd(v.fixed)} on a bond with a fixed coupon. It has ${usd(v.free)} of cash left over each year. The base rate goes ${rises ? 'up' : 'down'} by ${move(v.up)}. What does that change in a year? Leave out taxes, and put a minus in front of a fall.`,
        fields: [
          blank('more', 'Change in the interest bill', more, 'usdm', { decimals: 2, traps: [trap((v.float + v.fixed) * v.up, 'The bond’s coupon does not change.'), trap(v.float * v.up * 10, 'Check the decimal point. One point is 1%.'), trap(-more, 'The size is right and the direction is wrong.')] }),
          blank('left', 'Cash left over now', v.free - more, 'usdm', { decimals: 2, traps: [trap(v.free + more, rises ? 'The bill goes up, so less is left.' : 'The bill goes down, so more is left.')] }),
        ],
        hints: ['Which of the two debts notices when the base rate moves?', `One point on ${usd(v.float)} is ${usd(v.float * 0.01)} a year.`],
        solution: solution(`The bill goes ${rises ? 'up' : 'down'} by ${usd(Math.abs(more))}, and ${usd(v.free - more)} is left over.`, [
          step('Only the loan follows the base rate.', `${usd(v.float)} * ${fine(v.up)} = ${usd(more)}`), step('What is left over.', `${usd(v.free)} ${rises ? '-' : '+'} ${usd(Math.abs(more))} = ${usd(v.free - more)}`),
        ], 'One point on $100m is $1m a year. Only floating debt notices.', `The bond is fixed, so only the ${usd(v.float)} loan matters. ${move(v.up)[0].toUpperCase() + move(v.up).slice(1)} on that is ${usd(Math.abs(more))} a year. The company would have ${usd(v.free - more)} left over instead of ${usd(v.free)}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const base = r.step(2.5, 5, 0.25) / 100, margin = r.step(2.5, 5, 0.25) / 100; return { size: r.step(100, 600, 50), base, margin, fixed: roundTo(base + margin + r.pick([0.005, 0.0075, 0.01, 0.0125, 0.015]), 5), up: r.pick([0.02, 0.025, 0.03]), free: r.step(3, 25, 1) }; }, (v) => whole(v.size * (v.base + v.margin) * 10, v.size * v.fixed * 10, v.size * (v.base + v.up + v.margin) * 10) && whole(v.fixed * 400) && Math.abs(v.size * (v.base + v.up + v.margin) - v.size * (v.base + v.margin) - v.free) >= 1);
      const m = rateChange({ floating: v.size, margin: v.margin, fixedRate: v.fixed }, [v.base, v.base + v.up]), now = m.rows[0]!.total, then = m.rows[1]!.total, bill = v.size * v.fixed, stands = then - now <= v.free;
      return {
        kind: 'number', prompt: `${name} needs ${usd(v.size)}. It can pay the base rate plus ${fine(v.margin)}, and the base rate is ${fine(v.base)} today. Or it can pay a fixed ${fine(v.fixed)}. With the floating loan at today’s rate, it would have ${usd(v.free)} of cash left over a year. What does each one cost in the first year, at which base rate would they cost the same, and what would the floating loan cost if the base rate went up by ${move(v.up)}?`,
        fields: [
          blank('float', 'Floating, first year', now, 'usdm', { decimals: 1, traps: [trap(v.size * v.margin, 'Add the base rate to the margin.')] }), blank('fixed', 'Fixed, first year', bill, 'usdm', { decimals: 1 }),
          blank('even', 'Base rate at which both cost the same', m.even!, 'pct', { decimals: 2, within: { abs: 0.0002 }, traps: [trap(v.fixed - v.base, 'That is the margin that would do it. The margin is given. Which base rate goes with it?')] }),
          blank('then', `Floating, with the base rate ${move(v.up)} higher`, then, 'usdm', { decimals: 1 }),
        ],
        hints: ['The two cost the same when base rate plus margin equals the fixed rate.', `${fine(v.fixed)} less ${fine(v.margin)}. And each point costs ${usd(v.size * 0.01)} a year.`],
        solution: solution(`They cost the same at a base rate of ${fine(m.even!)}. ${stands ? 'The company could stand the higher bill.' : 'The company could not pay the higher bill, so I would fix the rate.'}`, [
          step('Floating, today.', `${usd(v.size)} * (${fine(v.base)} + ${fine(v.margin)}) = ${usd(now)}`), step('Fixed.', `${usd(v.size)} * ${fine(v.fixed)} = ${usd(bill)}`), step('The base rate that makes them the same.', `${fine(v.fixed)} - ${fine(v.margin)} = ${fine(m.even!)}`),
          step('Floating, after the rise.', `${usd(v.size)} * (${fine(v.base + v.up)} + ${fine(v.margin)}) = ${usd(then)}`), step('How much more that is, against the cash it has left over.', `${usd(then)} - ${usd(now)} = ${usd(then - now)}`),
        ], 'Fixed rate less margin is the base rate you are betting on. Then ask whether the company could stand to lose the bet.', `Floating costs ${usd(now)} and fixed ${usd(bill)} in the first year. Floating wins as long as the base rate averages less than ${fine(m.even!)}. But I would ask whether the company can take a rise. ${move(v.up)[0].toUpperCase() + move(v.up).slice(1)} would cost ${usd(then - now)} more a year, and it has ${usd(v.free)} to spare. So I would ${stands ? 'be comfortable with floating' : 'pay a bit more for the fixed rate'}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const fixed = r.step(3, 4.75, 0.25) / 100; return { size: r.step(100, 500, 50), margin: r.step(2.5, 5, 0.25) / 100, fixed, high: roundTo(fixed + r.pick([0.01, 0.015, 0.02, 0.025]), 4), low: roundTo(fixed - r.pick([0.01, 0.015, 0.02, 0.025]), 4) }; }, (v) => whole(v.size * (v.high + v.margin) * 10, v.size * (v.low + v.margin) * 10, v.size * (v.high - v.fixed) * 10, v.size * (v.fixed - v.low) * 10));
    const s = swapFlows({ notional: v.size, fixed: v.fixed, bases: [v.high, v.low], margin: v.margin }), [p, q] = s.rows;
    return {
      kind: 'grid', unit: 'usdm', decimals: 1, prompt: `${name} has ${an(usd(v.size))} loan at the base rate plus ${fine(v.margin)}. It wants a fixed rate, so it signs a swap on ${usd(v.size)}: each year it pays a bank ${fine(v.fixed)} and gets the base rate. Only the difference is paid. What happens in a year with a base rate of ${fine(v.high)}, and in one with ${fine(v.low)}? Put a minus in front of what the company pays on the swap.`,
      head: ['$ in millions', `Base rate ${fine(v.high)}`, `Base rate ${fine(v.low)}`],
      rows: [
        { label: 'Interest on the loan', cells: [ask(p!.loan, 'usdm', { decimals: 1, traps: [trap(v.size * v.high, 'Add the margin.')] }), ask(q!.loan, 'usdm', { decimals: 1, traps: [trap(v.size * v.low, 'Add the margin.')] })] },
        { label: 'From the bank on the swap', cells: [ask(p!.settles, 'usdm', { decimals: 1, traps: [trap(-p!.settles, 'The base rate is above what the company pays, so the bank owes the difference.'), trap(p!.receives, 'Only the difference is paid.')] }), ask(q!.settles, 'usdm', { decimals: 1, traps: [trap(-q!.settles, 'The base rate is below what the company pays, so the company owes the difference.')] })] },
        { label: 'What it pays in all', total: true, cells: [ask(p!.total, 'usdm', { decimals: 1, traps: [trap(p!.loan + p!.settles, 'What comes from the bank makes the bill smaller.')] }), ask(q!.total, 'usdm', { decimals: 1, traps: [trap(q!.loan + q!.settles, 'On top of the loan it pays the bank as well.')] })] },
      ],
      hints: ['Three rates are in play: the base rate, the margin and the swap rate. Which of them drops out?', `On the swap the company gets the base rate and pays ${fine(v.fixed)}. In the first case that is ${fine(roundTo(v.high - v.fixed, 4))} of ${usd(v.size)} coming in.`],
      solution: solution(`It pays ${usd(p!.total)} in both cases, which is ${fine(s.allIn)}.`, [
        step(`With a base rate of ${fine(v.high)} the loan costs more.`, `${usd(v.size)} * (${fine(v.high)} + ${fine(v.margin)}) = ${usd(p!.loan)}`), step('And the bank pays the difference on the swap.', `${usd(v.size)} * (${fine(v.high)} - ${fine(v.fixed)}) = ${usd(p!.settles)}`), step('In all.', `${usd(p!.loan)} - ${usd(p!.settles)} = ${usd(p!.total)}`),
        step(`With ${fine(v.low)} the loan is cheap, and the company pays the bank.`, `${usd(q!.loan)} + ${usd(-q!.settles)} = ${usd(q!.total)}`), step('The base rate cancels out. What stays is the swap rate and the margin.', `${fine(v.fixed)} + ${fine(v.margin)} = ${fine(s.allIn)}`),
      ], 'Pay fixed, get floating: the base rate cancels, and the company pays the swap rate plus its margin.', `The loan goes up and down with the base rate, and so does what the bank pays on the swap. So the base rate cancels out, and the company pays ${fine(v.fixed)} plus ${fine(v.margin)}, or ${fine(s.allIn)}, whatever happens. If rates fall it will wish it had not done it. It paid for being sure.`),
      seconds: 150,
    };
  }),

  drill('mkts.debt/underwrite', 'The bank promised the money', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ size: r.step(100, 900, 50), pays: r.pick([98, 99, 100]), fee: r.pick([0.015, 0.02, 0.0225, 0.025]), funds: r.pick([92, 93, 94, 95, 96, 97]) }), (v) => whole(v.size * v.fee * 10, (v.size * v.pays) / 100, (v.size * v.funds) / 100) && Math.abs(v.funds - v.pays + v.fee * 100) >= 0.5);
      const out = (v.size * v.pays) / 100, back = (v.size * v.funds) / 100, fee = v.size * v.fee, result = back + fee - out, even = v.pays - v.fee * 100;
      return {
        kind: 'number', prompt: `Your bank promised ${name} ${an(usd(v.size))} loan for a buyout. On the day of the closing it pays out ${ps(v.pays)} for every $100, and it keeps a fee of ${fine(v.fee)} of the loan. It meant to sell the loan to funds at the same price. Then the market turned, and the funds pay only ${ps(v.funds)}. What does the bank make or lose? Put a minus in front of a loss.`,
        fields: [
          blank('fee', 'Fee', fee, 'usdm', { decimals: 1 }),
          blank('gap', 'Lost on selling the loan', out - back, 'usdm', { decimals: 1, traps: [trap(v.size - back, `The bank paid out ${ps(v.pays)} for each $100, so count from there.`)] }),
          blank('result', 'The bank’s result', result, 'usdm', { decimals: 1, traps: [trap(back - out, 'It keeps the fee.'), trap(-result, 'The size is right. Check whether it is a gain or a loss.')] }),
        ],
        hints: ['What did the bank pay for the loan, and what does it get for it? Then add the fee.', `It paid ${ps(v.pays)} and gets ${ps(v.funds)} for each $100. The fee is ${ps(v.fee * 100)} for each $100.`],
        solution: solution(result > 0 ? `It still makes ${usd(result)}.` : `It loses ${usd(-result)}.`, [
          step('The fee.', `${usd(v.size)} * ${fine(v.fee)} = ${usd(fee)}`), step('What it loses on the loan itself.', `${usd(v.size)} * (${v.pays}% - ${v.funds}%) = ${usd(out - back)}`), step('Together.', `${usd(fee)} - ${usd(out - back)} = ${usd(result)}`), step('The price at which it comes out even, for each $100.', `${ps(v.pays)} - ${ps(v.fee * 100)} = ${ps(even)}`),
        ], 'A bank that underwrites can lose its fee and more. It breaks even at its own price less the fee.', `The bank paid ${ps(v.pays)} and got ${ps(v.funds)}, so it lost ${usd(out - back)} on the loan. Its fee was ${usd(fee)}, so it ${result > 0 ? `still made ${usd(result)}` : `lost ${usd(-result)} in all`}. It came out even at ${ps(even)}. The company has done nothing wrong in this story. Funds want a higher return than they did last month, so they pay less.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => ({ size: r.step(200, 900, 50), pays: r.pick([98, 98.5, 99]), fee: r.pick([0.02, 0.0225, 0.025]), funds: r.pick([90, 91, 92, 93, 94, 95]), flex: r.pick([1, 1.5, 2, 2.5, 3]) }), (v) => whole(v.size * v.fee * 10, (v.size * v.pays) / 50, (v.size * v.funds) / 50, (v.size * v.flex) / 50) && v.pays - v.flex > v.funds && Math.abs(v.funds - (v.pays - v.flex) + v.fee * 100) >= 0.5);
    const fee = v.size * v.fee, without = (v.size * (v.funds - v.pays)) / 100 + fee, cost = (v.size * v.flex) / 100, withIt = without + cost, even = v.pays - v.flex - v.fee * 100;
    return {
      kind: 'number', prompt: `Your bank promised ${name} ${an(usd(v.size))} loan at a price of ${ps(v.pays)} for every $100, with a fee of ${fine(v.fee)} of the loan. The contract lets the bank take up to ${many(v.flex, 'point')} more off that price if it cannot sell the loan. Bankers call that flex. Funds now pay ${ps(v.funds)}. What is the bank’s result without the flex and with all of it, and what does the flex cost the company? Put a minus in front of a loss.`,
      fields: [
        blank('without', 'The bank’s result without flex', without, 'usdm', { decimals: 1, traps: [trap(without - fee, 'It keeps the fee.')] }),
        blank('with', 'The bank’s result with flex', withIt, 'usdm', { decimals: 1, traps: [trap(without - cost, 'The bank pays the company less, so its result gets better.')] }),
        blank('cost', 'Less cash for the company', cost, 'usdm', { decimals: 1 }),
        blank('even', 'Lowest price at which the bank loses nothing, with flex', even, 'ps', { decimals: 2, within: { abs: 0.02 }, traps: [trap(v.pays - v.fee * 100, 'That is without the flex.'), trap(v.pays - v.flex, 'The fee helps as well.')] }),
      ],
      hints: ['Work for each $100 first: what the bank pays out, what it gets, and the fee.', `Without flex: ${ps(v.funds)} in, ${ps(v.pays)} out, and ${ps(v.fee * 100)} of fee. With flex it pays out ${ps(v.pays - v.flex)}.`],
      solution: solution(`${withIt >= 0 ? `With flex the bank makes ${usd(withIt)}` : `With flex the bank loses ${usd(-withIt)}`}, and ${without >= 0 ? `without it ${usd(without)}` : `without it it would lose ${usd(-without)}`}. The company gets ${usd(cost)} less.`, [
        step('Without flex.', `${usd(v.size)} * (${v.funds}% - ${v.pays}%) + ${usd(fee)} = ${usd(without)}`), step('What the flex takes from the company.', `${usd(v.size)} * ${v.flex}% = ${usd(cost)}`), step('With flex.', `${usd(without)} + ${usd(cost)} = ${usd(withIt)}`), step('The price at which it comes out even, for each $100.', `${ps(v.pays)} - ${ps(v.flex)} - ${ps(v.fee * 100)} = ${ps(even)}`),
      ], 'Flex moves the first part of the loss to the borrower. What is beyond it is the bank’s.', `For each $100 the bank gets ${ps(v.funds)} and pays out ${ps(v.pays)}, and it has ${ps(v.fee * 100)} of fee. The flex takes another ${many(v.flex, 'point')} from the company, or ${usd(cost)}. So the bank ends up at ${usd(withIt)} instead of ${usd(without)}. It loses nothing down to ${ps(even)}. That is why a borrower fights over the flex as hard as over the rate.`),
      seconds: 160,
    };
  }),
];
