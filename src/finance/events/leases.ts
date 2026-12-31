/** Leases: the right to use something, on one side, and the rent promised for it on the other. */
import { $, A, a, by, cr, dr, event, money, pct, rate, TAX, years, type EventKind, type Values } from './kit';
import { BELOW_EBIT, written } from './words';

const group = 'Leases';

/**
 * Lease payments never come out even. The books keep every decimal, so a lease worth $58.34477m goes on at exactly that. A page can only say "$58.3m", and
 * whoever answers goes on from $58.3m and can land a tenth away from the books. With `printed` in the values (see `asPrinted` in events.ts) an amount is
 * taken the way the page prints it, so the sums on the page are true as they stand. Each lease has two such amounts, the first with the bit 1 and the second
 * with the bit 2: 3 is a page, 0 is the books, and 1 is somebody who starts from the page and keeps every decimal from there.
 */
const kept = (v: Values, bit: 1 | 2, x: number): number => ((v.printed ?? 0) & bit ? written(x) : x);

/** What a string of equal yearly payments is worth today, the first one a year from now. */
const today = (v: Values): number => kept(v, 1, (v.rent * (1 - (1 + v.rate) ** -v.years)) / v.rate);
const interest = (v: Values): number => kept(v, 2, v.rate * today(v));
const paidDown = (v: Values): number => kept(v, 2, v.rent - interest(v));

/** The level yearly payment on a finance lease worth `value` today, and how much of the first one comes off what is owed. */
const payment = (v: Values): number => kept(v, 1, (v.value * v.rate) / (1 - (1 + v.rate) ** -v.life));
const firstOff = (v: Values): number => kept(v, 1, payment(v) - v.value * v.rate);
/** A year's share of the right to use it. */
const usedUp = (v: Values): number => kept(v, 2, v.value / v.life);

export const LEASES: EventKind[] = [
  event({
    id: 'operating-lease', group, name: 'Rents a warehouse', level: 3, skill: 'acct.debt', rounds: 2,
    inputs: [money('rent', 'Rent a year', 10, 5, 50, 5), years('years', 'Years of the lease', 5, 3, 10, 1), rate('rate', 'Borrowing rate', 0.06, 0.04, 0.09, 0.01), TAX],
    stages: [
      {
        name: 'The lease starts',
        ask: (v) => `A company takes on ${a(v.years)}-year operating lease on a warehouse for ${$(v.rent)} a year, paid at the end of each year. At its ${pct(v.rate)} borrowing rate, those payments are worth ${$(today(v))} today. What goes on the three statements on the day the lease starts?`,
        entry: (v) => ({ postings: [dr('rouAsset', today(v), 'none'), cr('leases', today(v), 'none')] }),
        why: (v) => ({
          'bs.rouAsset': `The company can use the warehouse for ${v.years} years, and that right goes on the books at ${$(today(v))}.`,
          'bs.leases': `The company has promised ${v.years} years of rent, and the promise is worth ${$(today(v))} today.`,
        }),
        say: (v) => `US rules put any lease longer than a year on the balance sheet. The company gets the right to use the warehouse, which is an asset, and owes the rent, which is a liability. Both go on at what the payments are worth today: ${$(today(v))}, less than the ${$(v.rent * v.years)} of rent added up, because most of it is years away. The income statement does not move, because the warehouse has not been used yet. No cash moves, so the cash flow statement is empty.`,
        slips: (v) => [
          { line: 'bs.leases', value: v.rent * v.years, note: `That is the rent added up. Money due years from now is worth less today, so the liability is ${$(today(v))}.` },
          { line: 'bs.ppe', value: today(v), note: 'The company does not own the warehouse. It has the right to use it, and that has its own line.' },
          { line: 'cf.debtIssued', value: today(v), note: 'No lender handed over any cash. Taking on a lease does not touch the cash flow statement.' },
        ],
        still: () => ({ 'bs.ppe': 'The company does not own the warehouse. It has the right to use it, and that has its own line.', 'bs.debt': 'The rent it has promised goes under lease liabilities, apart from loans and bonds.' }),
      },
      {
        name: 'The first year of rent',
        ask: (v) => `A company is one year into ${a(v.years)}-year operating lease that went on the books at ${$(today(v))}, using ${a(pct(v.rate))} rate. It pays ${$(v.rent)} of rent in cash. The tax rate is ${pct(v.tax)}. What does the year do to the three statements?`,
        entry: (v) => ({ postings: [dr('sga', v.rent), cr('cash', v.rent), dr('leases', paidDown(v), 'none'), cr('rouAsset', paidDown(v), 'none')], tax: v.tax }),
        why: (v) => ({
          'is.sga': `An operating lease is charged as plain rent, the same ${$(v.rent)} every year.`,
          'bs.leases': `The rent covers ${$(interest(v))} of interest on the lease. The other ${$(paidDown(v))} brings down what is owed.`,
          'bs.rouAsset': `The right to use the warehouse is a year shorter. It comes down by the same ${$(paidDown(v))}, so the yearly cost stays level.`,
        }),
        say: (v, c) => `The whole ${$(v.rent)} is rent, so EBITDA is down ${$(v.rent)} and net income is ${by(c.ni)}. It is paid in cash, so there is nothing to add back, and cash is ${by(c.cash)}. On the balance sheet, the lease liability and the right-of-use asset both fall by ${$(paidDown(v))}, which is the rent less the interest built into it. Because the rent is already inside EBITDA, I leave this liability out of enterprise value when I use an EBITDA multiple.`,
        slips: (v) => [
          { line: 'bs.leases', value: -v.rent, note: `${$(interest(v))} of the rent is interest, so only ${$(paidDown(v))} comes off the liability.` },
          { line: 'cf.debtRepaid', value: -paidDown(v), note: 'That is how a finance lease works. Rent on an operating lease stays under operations.' },
        ],
        still: () => ({ 'is.interestExpense': 'An operating lease shows one rent cost. The interest inside it is not split out.', 'is.amortization': 'Of the two kinds of lease, only a finance lease uses that line. An operating lease shows one rent cost.', 'cf.debtRepaid': 'Rent on an operating lease is all under operations.' }),
      },
    ],
  }),

  event({
    id: 'finance-lease', group, name: 'Leases a machine for its whole life', level: 3, skill: 'acct.debt', rounds: 2,
    inputs: [money('value', 'Value of the lease', 100, 50, 200, 50), years('life', 'Years', 5, 4, 10, 1), rate('rate', 'Interest rate', 0.05, 0.04, 0.1, 0.01), TAX],
    stages: [
      {
        name: 'The lease starts',
        ask: (v) => `A company leases a machine for ${v.life} years, which is as long as the machine will last. That makes it a finance lease. The payments are worth ${$(v.value)} today. What goes on the three statements on the day the lease starts?`,
        entry: (v) => ({ postings: [dr('rouAsset', v.value, 'none'), cr('leases', v.value, 'none')] }),
        why: (v) => ({
          'bs.rouAsset': `The company will use up the whole machine, so it books the right to use it at ${$(v.value)}.`,
          'bs.leases': `The payments it has promised are worth ${$(v.value)} today.`,
        }),
        say: (v) => `The company will use the machine for its whole life, so this is close to buying it with a loan. The right to use it goes on as an asset at ${$(v.value)}, and the promised payments go on as a lease liability at ${$(v.value)}. Nothing touches the income statement yet, because the machine has not been used. No cash has moved, so the cash flow statement stays empty, and a note to the statements says what happened.`,
        slips: (v) => [
          { line: 'cf.capex', value: -v.value, note: 'No cash went out, so there is no capital spending. The payments show up as they are made.' },
          { line: 'cf.debtIssued', value: v.value, note: 'It is close to a loan, but nobody handed over cash, so the cash flow statement stays empty.' },
        ],
        still: () => ({ 'cf.capex': 'No cash went out, so there is no capital spending.', 'cf.debtIssued': 'Nobody handed over any cash.' }),
      },
      {
        name: 'The first year',
        ask: (v) => `${A(v.life)}-year finance lease went on the books at ${$(v.value)}. The company pays ${$(payment(v))} at the end of every year. In the first year ${$(v.value * v.rate)} of that is interest, and ${$(firstOff(v))} comes off what it owes. The tax return follows the books, at ${pct(v.tax)}. What does the year do to the three statements?`,
        entry: (v) => ({
          postings: [
            dr('amortization', usedUp(v)), cr('rouAsset', usedUp(v), 'da'),
            dr('interestExpense', v.value * v.rate), dr('leases', firstOff(v), 'debtRepaid'), cr('cash', payment(v)),
          ],
          tax: v.tax,
        }),
        why: (v) => ({
          'is.amortization': `The ${$(v.value)} right is used up evenly over ${v.life} years: ${$(usedUp(v))} a year.`,
          'is.interestExpense': `${$(v.value * v.rate)} of the payment is interest on what the company owes.`,
          'cf.da': `Using up the right to the machine takes no cash, so ${$(usedUp(v))} goes back.`,
          'cf.debtRepaid': `The ${$(firstOff(v))} that pays down the lease is financing, as it would be on a loan.`,
          'bs.rouAsset': `One year of ${v.life} is used up, which is ${$(usedUp(v))}.`,
          'bs.leases': `The part of the payment that is not interest, ${$(firstOff(v))}, brings down what is owed. That part is smallest in the first year, so the liability falls more slowly than the asset at first.`,
        }),
        say: (v, c) => `A finance lease works like a loan on something you use up. The income statement shows ${$(usedUp(v))} of amortization and ${$(v.value * v.rate)} of interest, so EBITDA does not move and net income is ${by(c.ni)}. I add back the amortization, and the ${$(firstOff(v))} that pays down the lease goes under financing, so cash is ${by(c.cash)}. On the balance sheet, the right-of-use asset is down ${$(usedUp(v))} and the lease liability ${$(firstOff(v))}, because interest is highest early on. An operating lease would have put it all in rent, which comes off EBITDA.`,
        slips: (v) => [
          { line: 'is.sga', value: payment(v), note: 'That is how an operating lease works, as one rent cost. A finance lease splits into amortization and interest.' },
          { line: 'cf.debtRepaid', value: -payment(v), note: `The ${$(v.value * v.rate)} of interest already went through net income. Only ${$(firstOff(v))} pays down the lease.` },
          { line: 'bs.leases', value: -usedUp(v), note: `That is what comes off the asset. The liability falls by the payment less the interest, which is ${$(firstOff(v))}.` },
        ],
        still: () => ({ 'is.depreciation': 'The company does not own the machine. What it uses up is the right to use it, and that is amortization.', 'cf.capex': 'The payments cover interest and what is owed on the lease, so none of the cash is capital spending.', 'is.sga': 'A finance lease has no rent line. Its cost is amortization and interest.', 'is.ebitda': 'Amortization and interest both come off below EBITDA.' }),
      },
    ],
  }),

  event({
    id: 'sale-leaseback', group, name: 'Sells its building and rents it back', level: 3, skill: 'acct.debt',
    inputs: [money('book', 'On the books at', 60, 40, 100, 20), money('gain', 'Sold for this much more', 40, 10, 60, 10), money('rent', 'Value today of the rent promised', 40, 10, 40, 10), TAX],
    stages: [{
      ask: (v) => `A company sells its head office for ${$(v.book + v.gain)} in cash and rents it back. The building is on the books at ${$(v.book)}. The rent it promises is worth ${$(v.rent)} today. The price is fair, it counts as a sale, and the gain is taxed now at ${pct(v.tax)}. What happens on the three statements?`,
      entry: (v) => ({
        postings: [dr('cash', v.book + v.gain), cr('ppe', v.book, 'saleProceeds'), cr('otherIncome', v.gain, { off: 'gains', on: 'saleProceeds' }), dr('rouAsset', v.rent, 'none'), cr('leases', v.rent, 'none')],
        tax: v.tax,
      }),
      why: (v) => ({
        'is.otherIncome': `It sold for ${$(v.book + v.gain)} and was on the books at ${$(v.book)}, so the gain is ${$(v.gain)}. ${BELOW_EBIT}`,
        'cf.gains': `The ${$(v.gain)} gain is part of the sale price, so it moves out of operations and into investing.`,
        'bs.ppe': `The building belongs to the buyer now, so the full ${$(v.book)} comes off.`,
        'bs.rouAsset': `The company can stay in the building, and that right is worth ${$(v.rent)}.`,
        'bs.leases': `The rent it has promised the new owner is worth ${$(v.rent)} today.`,
      }),
      say: (v, c) => `There are two parts, a sale and a lease. The sale makes a gain of ${$(v.gain)}, so net income is ${by(c.ni)}. On the cash flow statement I take the gain out of operations and show the full ${$(v.book + v.gain)} under investing, so cash is ${by(c.cash)}. The building comes off PP&E at ${$(v.book)}. Then the lease adds ${$(v.rent)} to each side, with no cash. The company has the money today, and it has rent to pay from now on.`,
      slips: (v) => [
        { line: 'cf.saleProceeds', value: v.gain, note: `The buyer paid the whole ${$(v.book + v.gain)}, and all of it is investing. The gain is only the part above book value.` },
        { line: 'cf.debtIssued', value: v.book + v.gain, note: 'This counts as a real sale, so the cash is investing. It would be a loan only if the company had kept control of the building.' },
        { line: 'bs.ppe', value: 0, note: 'The company still sits in the building and no longer owns it, so it comes off PP&E.' },
      ],
      still: () => ({ 'is.revenue': 'Selling its head office is not the business, so only the gain shows up, on its own line.', 'bs.debt': 'The promise to pay rent goes under lease liabilities.', 'cf.debtIssued': 'The cash came from a buyer, so it is investing.', 'is.sga': 'The rent starts tomorrow.' }),
    }],
  }),
];
