/** The income statement: building one from facts, reading one, and seeing what moves the profit. */
import { $, companyName, drill, fact, facts, n, options, pct, plain, solution, step, trap, type Block, type Drill, type Fact, type Rng } from '~/drills/kit';
import { a, ask, blank, deal, draw, maker, named, whole, type Card } from './_kit';

// ------------------------------------------------------------------------------------------------ building one

interface Lines { revenue: number; cogs: number; opex: number; da: number; interest: number }
const work = ({ revenue, cogs, opex, da, interest }: Lines) => {
  const gross = revenue - cogs, ebitda = gross - opex, ebit = ebitda - da, preTax = ebit - interest, tax = preTax * 0.25;
  return { gross, ebitda, ebit, preTax, tax, net: preTax - tax };
};

/** What a year looks like from the shop floor. Volumes are in thousands, prices in dollars. */
const SHOPS: { kind: string; sold: string; price: string; cost: string; volume: [number, number, number]; dollars: [number, number, number] }[] = [
  { kind: 'Cycles', sold: 'Bikes sold', price: 'Price of a bike', cost: 'Cost to build one', volume: [200, 600, 100], dollars: [400, 900, 100] },
  { kind: 'Dental', sold: 'Patient visits', price: 'Fee for a visit', cost: 'Dentist and supplies for each visit', volume: [800, 2000, 200], dollars: [150, 250, 50] },
  { kind: 'Freight', sold: 'Truckloads hauled', price: 'Price of a load', cost: 'Driver and fuel for each load', volume: [100, 300, 50], dollars: [1000, 2000, 500] },
  { kind: 'Software', sold: 'Customers on a yearly plan', price: 'Fee for the year', cost: 'Hosting and support for each', volume: [50, 200, 10], dollars: [1000, 3000, 500] },
  { kind: 'Coffee', sold: 'Bags of coffee sold', price: 'Price of a bag', cost: 'Beans, roasting and shipping per bag', volume: [10000, 30000, 5000], dollars: [10, 20, 5] },
  { kind: 'Pump', sold: 'Pumps sold', price: 'Price of a pump', cost: 'Cost to make one', volume: [20, 60, 10], dollars: [4000, 8000, 1000] },
];

function buildIt(rng: Rng, level: 1 | 2 | 3) {
  const shop = rng.pick(SHOPS), name = level === 3 ? named(rng, shop.kind) : maker(rng);
  const x = draw(rng, (r) => {
    const volume = r.step(...shop.volume), price = r.step(...shop.dollars), each = price * r.pick([0.4, 0.5, 0.6]);
    const revenue = level === 3 ? (volume * price) / 1000 : r.step(100, 800, 50), staff = r.step(100, 400, 50), pay = r.pick([80, 100, 120]), rent = r.step(5, 30, 1);
    const life = r.pick([5, 8, 10, 20]), da = r.step(4, 30, 1), loan = r.step(40, 200, 20), rate = r.pick([0.05, 0.1]);
    return {
      volume, price, each, revenue, staff, pay, rent, life, loan, rate, da,
      cogs: level === 3 ? (volume * each) / 1000 : revenue * r.pick([0.4, 0.5, 0.6]), opex: level === 3 ? (staff * pay) / 1000 + rent : revenue * r.pick([0.1, 0.2]) + r.pick([0, 5]), interest: loan * rate,
      machine: r.step(20, 60, 2), repaid: r.step(10, 40, 5), dividend: r.step(3, 15, 1),
    };
  }, (v) => { const w = work(v); return whole(v.each, v.cogs, v.opex, v.interest, w.tax) && w.net >= 9 && w.net < 90 && w.ebitda <= 0.3 * v.revenue && v.interest <= 0.3 * w.ebitda; });
  const w = work(x), taxNote = 'You taxed EBIT. Interest comes off first, because it is deductible.';
  const extras: Fact[] = [
    fact('Paid for a new machine on the last day of the year', x.machine, 'usdm', 0), fact('Paid back to the bank on the last day of the year', x.repaid, 'usdm', 0), fact('Dividend paid to shareholders', x.dividend, 'usdm', 0),
  ];
  const given = level === 3
    ? [fact(shop.sold, plain(x.volume * 1000, 0)), fact(shop.price, x.price, 'usd', 0), fact(shop.cost, x.each, 'usd', 0), fact('Office staff', `${x.staff} people at $${plain(x.pay * 1000, 0)} each`), fact('Rent and marketing', x.rent, 'usdm', 0), fact('Equipment', `cost ${$(x.da * x.life)}, lasts ${x.life} years`), fact('Bank loan, all year', `${$(x.loan)} at ${pct(x.rate)}`)]
    : [fact('Charged customers', x.revenue, 'usdm', 0), fact('Cost of making what was sold', x.cogs, 'usdm', 0), fact('Salaries, rent and marketing', x.opex, 'usdm', 0), fact('Depreciation for the year', x.da, 'usdm', 0), fact('Interest on the bank loan', x.interest, 'usdm', 0)];
  const show = [facts(rng.shuffle([...given, ...extras]), 'What happened this year'), facts([fact('Tax rate', 0.25, 'pct')])];
  const free = (v: number, traps: Parameters<typeof ask>[2] = {}) => (level === 1 ? v : ask(v, 'usdm', { decimals: 0, ...traps }));
  return { name, x, w, show, free, taxNote };
}

// ------------------------------------------------------------------------------------------------ sorting

const WHERE: Card[] = [
  ['Sales made this year', 'is', 'Revenue covers the whole year, so it is on the income statement.'],
  ['What the goods sold this year cost to make', 'is', 'That is cost of goods sold, the second line down.'],
  ['This year’s salaries for the office staff', 'is', 'Part of SG&A, the cost of running the company for the year.'],
  ['The interest the lenders charged for the year', 'is', 'Interest is a cost of the year. It sits between EBIT and pre-tax income.'],
  ['How much each share earned', 'is', 'Earnings per share is at the very bottom of the income statement.'],
  ['The tax charge on this year’s profit', 'is', 'Tax expense comes off just above net income.'],
  ['What customers still owe', 'bs', 'Accounts receivable: an amount on one day, so it is on the balance sheet.'],
  ['Goods in the warehouse on the last day of the year', 'bs', 'Inventory is something the company owns on one day.'],
  ['What is still owed on the bank loan', 'bs', 'Debt is what is owed on one day. The interest on it is a yearly cost.'],
  ['Every profit since the company began that was never paid out', 'bs', 'Retained earnings: a running total, kept in equity.'],
  ['Insurance already paid for next year', 'bs', 'A prepaid expense. The cover is still to come, so it is an asset until then.'],
  ['What suppliers are waiting to be paid', 'bs', 'Accounts payable: what is owed on one day.'],
  ['What the equipment is carried at today', 'bs', 'PP&E, net of all the depreciation so far.'],
  ['What it spent on new equipment this year', 'cf', 'Capital spending is under investing. The income statement only shows depreciation, a slice at a time.'],
  ['How much of the loan was paid back this year', 'cf', 'Paying back a loan is under financing. It is not a cost, so it never touches the income statement.'],
  ['The dividend paid to shareholders', 'cf', 'It is paid out of profit after profit has been counted, so it shows under financing.'],
  ['Cash spent buying back its own shares', 'cf', 'A payment to shareholders, under financing. It is not a cost of doing business.'],
  ['Cash raised by selling new shares', 'cf', 'Money from owners is not revenue. It shows under financing.'],
  ['Cash from new loans taken out this year', 'cf', 'Borrowed money is not revenue. It shows under financing.'],
];

const m = (low: number, high: number, by = 1) => (r: Rng): string => $(r.step(low, high, by));
const COST: Card[] = [
  [(r) => `${m(3, 20)(r)} for this year’s advertising`, 'now', 'The ads ran this year, so it is all a cost now, even if they help sales later.'],
  [(r) => `${m(4, 18)(r)} of interest on its loans`, 'now', 'The price of using the money this year.'],
  [(r) => `${m(10, 60, 5)(r)} of office salaries`, 'now', 'The work was done this year.'],
  [(r) => `${m(1, 5)(r)} owed to its lawyers for work done this year, to be paid in January`, 'now', 'The work was done this year, so it counts this year. The unpaid bill is a liability.'],
  [(r) => `${m(1, 6)(r)} to repair a broken conveyor belt`, 'now', 'A repair keeps the equipment as it was. It does not make it better or last longer.'],
  [(r) => `${m(5, 40, 5)(r)} of its own research on new products`, 'now', 'US rules charge research and development as it happens, because nobody knows what it will be worth.'],
  [(r) => `${m(40, 200, 20)(r)} for a factory`, 'spread', 'It will be used for years, so each year carries a slice of the cost as depreciation.'],
  [(r) => `${m(4, 20, 2)(r)} for delivery trucks`, 'spread', 'They last for years, so the cost is spread over those years.'],
  [(r) => `${m(10, 50, 5)(r)} for another company’s patent`, 'spread', 'A patent runs out on a known date, so its cost is amortized until then.'],
  [(r) => `${m(6, 30, 3)(r)} to fit out new stores`, 'spread', 'Counters and lighting last for years, so they are depreciated.'],
  [(r) => `${m(5, 25, 5)(r)} for a new factory roof that will last 20 years`, 'spread', 'It makes the building last, so it is capital spending and it is depreciated.'],
  [(r) => `${m(10, 60, 5)(r)} for coats it will sell next winter`, 'sold', 'They wait in inventory and become cost of goods sold when somebody buys them.'],
  [(r) => `${m(5, 30, 5)(r)} of factory wages to make chairs that are still in the warehouse`, 'sold', 'Factory wages are part of what the chairs cost, so they wait in inventory with the chairs.'],
  [(r) => `${m(10, 50, 5)(r)} for steel that is still in its yard`, 'sold', 'The steel becomes a cost when the things made from it are sold.'],
  [(r) => `${m(10, 80, 10)(r)} to pay back part of a loan`, 'never', 'It gives back money that was borrowed. Only the interest is a cost.'],
  [(r) => `${m(5, 40, 5)(r)} of dividends`, 'never', 'Dividends share out the profit after it has been counted.'],
  [(r) => `${m(10, 60, 10)(r)} to buy back its own shares`, 'never', 'Money returned to the owners. It comes off equity.'],
  [(r) => `${m(5, 30, 5)(r)} for a plot of land`, 'never', 'Land does not wear out, so it is not depreciated. It only costs profit if it loses value or is sold for less.'],
  [(r) => `${m(20, 90, 10)(r)} moved from its bank account into Treasury bills`, 'never', 'One asset became another. Nothing was used up.'],
];

const LADDER: [name: string, described: string][] = [
  ['Revenue', 'What customers were charged for the year'],
  ['Cost of goods sold', 'What it cost to make the things that were sold'],
  ['Gross profit', 'What is left once the goods are paid for'],
  ['SG&A', 'Office salaries, rent and marketing'],
  ['EBITDA', 'Profit from operations before any charge for wear and tear'],
  ['Depreciation and amortization', 'This year’s share of what the equipment cost'],
  ['EBIT', 'Profit from operations, before anything goes to lenders'],
  ['Interest expense', 'What the lenders charged'],
  ['Pre-tax income', 'The profit the government taxes'],
  ['Taxes', 'The government’s share'],
  ['Net income', 'What is left for everyone who owns shares'],
  ['Preferred dividends', 'What the preferred shareholders are due'],
  ['Net income to common shareholders', 'What is left for the common shareholders'],
  ['Earnings per share', 'What one common share earned'],
];

// ------------------------------------------------------------------------------------------------ reading one

/** Two years of an income statement down to pre-tax income. */
function twoYears(title: string, years: Lines[]): Block {
  const ws = years.map(work), row = (label: string, f: (i: number) => number) => [label, ...years.map((_, i) => f(i))];
  return {
    type: 'table', title, head: ['$ in millions', 'Last year', 'This year'], decimals: 0, totals: [2, 4, 6, 8],
    rows: [row('Revenue', (i) => years[i].revenue), row('Cost of goods sold', (i) => years[i].cogs), row('Gross profit', (i) => ws[i].gross), row('SG&A', (i) => years[i].opex), row('EBITDA', (i) => ws[i].ebitda), row('Depreciation', (i) => years[i].da), row('EBIT', (i) => ws[i].ebit), row('Interest', (i) => years[i].interest), row('Pre-tax income', (i) => ws[i].preTax)],
  };
}
const points = (x: number): string => `${n(Math.abs(x) * 100)} ${Math.abs(Math.abs(x) * 100 - 1) < 1e-9 ? 'point' : 'points'}`;

export const drills: Drill[] = [
  drill('acct.is/build', 'Build the income statement', [1, 2, 3], (rng, level) => {
    const { name, x, w, show, free, taxNote } = buildIt(rng, level), mixed = level > 1;
    const cell = (v: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(v, 'usdm', { decimals: 0, traps });
    return {
      kind: 'grid', unit: 'usdm', decimals: 0,
      prompt: level === 1 ? `Here is one year at ${name}. Fill in the totals, down to net income. The tax rate is 25%.` : level === 2 ? `This is what happened at ${name} this year, in no order. Build its income statement. Some of these do not belong on it.` : `You know these facts about ${name}, and nobody has sent you any statements. Build this year’s income statement. Some of the facts do not belong on it.`,
      show: mixed ? show : undefined,
      head: ['$ in millions', 'This year'],
      rows: [
        { label: 'Revenue', cells: [free(x.revenue)] },
        { label: 'Cost of goods sold', cells: [free(x.cogs)] },
        { label: 'Gross profit', cells: [cell(w.gross)], total: true },
        { label: 'Operating costs', cells: [free(x.opex, { traps: [level === 3 && trap(x.rent, 'That is rent and marketing. The office staff have to be paid as well.'), level === 3 && trap(x.opex - x.rent, 'That is the office staff. Rent and marketing go here too.')] })] },
        { label: 'EBITDA', cells: [cell(w.ebitda, trap(w.ebit, 'That is after depreciation. EBITDA is the line above it.'), mixed && trap(w.ebitda - x.machine, 'You took the new machine off. It is capital spending, and it will reach this statement a slice at a time as depreciation.'))], total: true },
        { label: 'Depreciation', cells: [free(x.da, { traps: [trap(x.machine, 'That is the price of the new machine. It arrived on the last day, so none of its cost has been used up yet.'), trap(x.machine + x.da, 'You added the price of the new machine. Only the wear and tear of the year goes here.'), level === 3 && trap(x.da * x.life, 'That is what the equipment cost. Divide it by the years it lasts.')] })] },
        { label: 'EBIT', cells: [cell(w.ebit, mixed && trap(w.ebitda - x.machine, 'You took off the price of the machine in place of the year’s depreciation.'))], total: true },
        { label: 'Interest', cells: [free(x.interest, { traps: [trap(x.repaid, 'That is the loan being paid back. Only the interest is a cost.'), trap(x.repaid + x.interest, 'You added the loan being paid back. Only the interest is a cost.')] })] },
        { label: 'Pre-tax income', cells: [cell(w.preTax, mixed && trap(w.preTax - x.repaid, 'You took off the loan being paid back. That returns borrowed money, so it is not a cost.'))], total: true },
        { label: 'Taxes', cells: [cell(w.tax, trap(w.ebit * 0.25, taxNote))] },
        { label: 'Net income', cells: [cell(w.net, mixed && trap(w.net - x.dividend, 'You took off the dividend. It is paid out of net income, so it comes after this line.'), trap(w.preTax, 'That is before tax.'), trap(w.preTax - w.ebit * 0.25, taxNote))], total: true },
      ],
      hints: ['Go down the page in order: sales, the cost of what was sold, the cost of running the company, then depreciation, interest and tax.', level === 1 ? 'Each total is the one above it, less the line in between. Tax is a quarter of pre-tax income.' : 'Buying a machine, paying back a loan and paying a dividend all use cash. None of them is a cost of this year.'],
      solution: solution(
        `Net income is ${$(w.net)}, on EBITDA of ${$(w.ebitda)}.`,
        [
          ...(level === 3 ? [
            step('Revenue is the number sold times the price.', `${plain(x.volume * 1000, 0)} * $${plain(x.price, 0)} = ${$(x.revenue)}`),
            step('Cost of goods sold uses the same number, times what each one costs.', `${plain(x.volume * 1000, 0)} * $${plain(x.each, 0)} = ${$(x.cogs)}`),
            step('Operating costs are the office staff plus rent and marketing.', `${x.staff} * $${plain(x.pay * 1000, 0)} + ${$(x.rent)} = ${$(x.opex)}`),
          ] : []),
          step('Gross profit less operating costs is EBITDA.', `${$(x.revenue)} - ${$(x.cogs)} - ${$(x.opex)} = ${$(w.ebitda)}`),
          step(level === 3 ? 'Depreciation is the cost of the equipment over the years it lasts. Interest is the loan times its rate.' : 'Depreciation and interest come off next.', level === 3 ? `${$(w.ebitda)} - ${$(x.da * x.life)} / ${x.life} - ${$(x.loan)} * ${pct(x.rate)} = ${$(w.preTax)}` : `${$(w.ebitda)} - ${$(x.da)} - ${$(x.interest)} = ${$(w.preTax)}`),
          step('Tax takes a quarter, and the rest is net income.', `${$(w.preTax)} * (1 - 25%) = ${$(w.net)}`),
          ...(level === 1 ? [] : [step(`The machine, the loan paid back and the dividend stay off this statement. They are on the cash flow statement: ${$(x.machine)} under investing, and ${$(x.repaid)} and ${$(x.dividend)} under financing.`)]),
        ],
        level === 1 ? 'Every total is the one above it, less the costs in between.' : 'A payment is only a cost when something has been used up. Buying equipment, repaying a loan and paying a dividend use up nothing this year.',
      ),
      seconds: [80, 150, 240][level - 1],
    };
  }),

  drill('acct.is/order', 'From revenue to net income, in order', [1, 2], (rng, level) => {
    const top = level === 1 ? LADDER.slice(0, 11) : LADDER, count = level === 1 ? 6 : 8, taken = new Set(rng.some(top.slice(1).map((_, i) => i + 1), count - 1)), rows = top.filter((_, i) => i === 0 || taken.has(i));
    const name = companyName(rng), prompt = level === 1
      ? rng.pick([`“Walk me down the income statement of ${name}.” Put these lines in order, from the top.`, `A trainee pasted the income statement of ${name} into a spreadsheet, and the lines came out jumbled. Put them back in order, from the top.`, `You are typing up the income statement of ${name} from notes. Which line comes first, and which after that?`])
      : rng.pick([`These lines from ${name} are described and not named. Put them in the order they come on its income statement.`, `The owner of ${name} explains the income statement in plain words, all out of order. Put it right, from the top.`, `No names this time, only what each line means. Put the income statement of ${name} in order.`]);
    return {
      kind: 'order', prompt, first: 'Top of the page', last: 'Bottom of the page',
      items: rows.map(([name, described]) => (level === 1 ? name : described)),
      hints: ['Start with what came in. Then ask who gets paid next: the people who made the goods, the office, the lenders, the government, the owners.', 'Every total comes straight after the costs that were taken off to reach it.'],
      solution: solution(
        rows.map(([name]) => name).join(', ') + '.',
        [
          ...(level === 2 ? [step('Here is what each one is called.', undefined, { type: 'table', head: ['What it means', 'The name'], rows: rows.map(([name, described]) => [described, name]) })] : []),
          step('Sales first, then the cost of what was sold. That leaves gross profit.'),
          step('Next comes the cost of running the company. That leaves EBITDA, and after depreciation and amortization, EBIT.'),
          step('Then the lenders and the government: interest, pre-tax income, taxes, net income.'),
          ...(level === 2 ? [step('Last come the owners. Preferred holders go first, and what is left is shared among the common shares.')] : []),
        ],
        'Sales pay for the goods and the staff first, then wear and tear, then the lenders, then the government. The owners get what is left.',
        'I start with revenue and take off cost of goods sold to get gross profit. Operating expenses bring me to EBITDA, depreciation and amortization to EBIT, interest to pre-tax income, and taxes to net income.',
      ),
      seconds: 45,
    };
  }),

  drill('acct.is/which-statement', 'Which statement is it on?', [1, 2], (rng, level) => {
    const easy = new Set([0, 1, 2, 3, 6, 7, 8, 11, 13, 14, 15, 17]), pool = level === 1 ? WHERE.filter((_, i) => easy.has(i)) : WHERE;
    const cards = deal(rng, pool, level === 1 ? { is: 2, bs: 2, cf: 2 } : { is: 2, bs: 3, cf: 3 });
    return {
      kind: 'sort',
      prompt: rng.pick(['You need these figures for a company. Which statement would you open to find each one?', 'A client asks where to find each of these. Which statement do you send them to?', 'Dana wants each of these figures traced to its page. Which statement is it on?']),
      bins: [{ id: 'is', label: 'Income statement' }, { id: 'bs', label: 'Balance sheet' }, { id: 'cf', label: 'Cash flow statement' }],
      cards,
      hints: ['Is it an amount on one day, or an amount for the whole year?', 'If it covers the year, ask whether it is something earned or used up. If it is only money moving, it is on the cash flow statement.'],
      solution: solution('One day’s amounts are on the balance sheet. What was earned and used up over the year is on the income statement. Money that only moved is on the cash flow statement.', cards.map((c) => step(`**${c.text}.** ${c.why}`)), 'A balance sheet is a photograph of one day. The other two statements cover a period.', 'The balance sheet shows what a company has and owes on one day. The income statement and the cash flow statement cover the whole period: one counts what was earned, the other counts the cash.'),
    };
  }),

  drill('acct.is/when-a-cost', 'When does it become a cost?', [1, 2, 3], (rng, level) => {
    const plainOnes = new Set([0, 1, 2, 6, 7, 8, 14, 15, 16]), pool = level === 1 ? COST.filter((_, i) => plainOnes.has(i)) : COST;
    const cards = deal(rng, pool, level === 1 ? { now: 2, spread: 2, never: 2 } : level === 2 ? { now: 2, spread: 2, sold: 2, never: 1 } : { now: 3, spread: 2, sold: 2, never: 2 });
    const bins = [{ id: 'now', label: 'This year' }, { id: 'spread', label: 'A slice each year' }, { id: 'sold', label: 'When the goods sell' }, { id: 'never', label: 'Never' }];
    return {
      kind: 'sort',
      prompt: rng.pick(['These all came up at a company this year. When does each one count as a cost on the income statement?', 'A client reads you a list of what the company paid for or agreed to pay this year. When does each one become a cost on the income statement?', '“We spent a lot this year. How much of it hits earnings, and when?” Sort the list.']),
      bins: level === 1 ? bins.filter((b) => b.id !== 'sold') : bins,
      cards,
      hints: ['Ask what the money bought, and when that is used up.', 'Used up this year: a cost now. Lasts for years: a slice each year. Waiting to be sold: when it sells. Nothing used up at all: never.'],
      solution: solution('A cost counts when the thing it paid for is used up.', cards.map((c) => step(`**${c.text}.** ${c.why}`)), 'The income statement counts what was used up in the year. When it was paid for does not matter.', 'I ask what the money bought and when it gets used up. This year’s work is an expense now, equipment is spread over its life, inventory waits until it is sold, and paying back a loan or paying a dividend is never an expense.'),
    };
  }),

  drill('acct.is/margins', 'Margins from a statement', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const x = draw(rng, (r) => { const revenue = r.pick([50, 80, 120, 200, 250, 400, 500, 600, 800]), cogs = revenue * r.step(0.4, 0.75, 0.05), opex = revenue * r.step(0.1, 0.3, 0.05), da = revenue * r.step(0.01, 0.05, 0.01), interest = revenue * r.step(0.01, 0.04, 0.01); return { revenue, cogs, opex, da, interest }; }, (v) => { const w = work(v), margin = w.ebitda / v.revenue; return whole(v.cogs, v.opex, v.da, v.interest, w.tax, (w.net / v.revenue) * 200) && margin > 0.09 && margin < 0.31 && w.net / v.revenue > 0.02; });
      const w = work(x);
      return {
        kind: 'number', prompt: rng.pick([`Here is a year at ${name}. What are its gross margin, EBITDA margin and net margin?`, `“What are the margins?” Give the gross, EBITDA and net margin for ${name}.`, `You are filling in a one-page profile of ${name}. It needs the gross margin, the EBITDA margin and the net margin.`]),
        show: [facts([fact('Revenue', x.revenue, 'usdm', 0), fact('Cost of goods sold', x.cogs, 'usdm', 0), fact('SG&A', x.opex, 'usdm', 0), fact('Depreciation', x.da, 'usdm', 0), fact('Interest', x.interest, 'usdm', 0), fact('Taxes', w.tax, 'usdm', 0)])],
        fields: [
          blank('gross', 'Gross margin', w.gross / x.revenue, 'pct', { traps: [trap(w.gross / x.cogs, 'You divided by the cost. That is the markup. A margin is a share of revenue.'), trap(x.cogs / x.revenue, 'That is the share that went on making the goods. The margin is what is left.')] }),
          blank('ebitda', 'EBITDA margin', w.ebitda / x.revenue, 'pct', { traps: [trap(w.ebit / x.revenue, 'You took depreciation off. EBITDA is before it.'), trap(w.ebitda / w.gross, 'You divided by gross profit. Every margin is a share of revenue.')] }),
          blank('net', 'Net margin', w.net / x.revenue, 'pct', { traps: [trap(w.preTax / x.revenue, 'That is before tax.'), trap(w.ebit / x.revenue, 'That is before interest and tax.')] }),
        ],
        hints: ['Every margin is a profit divided by revenue.', `Gross profit is ${$(x.revenue)} less ${$(x.cogs)}. Keep going down from there.`],
        solution: solution(`Gross margin ${pct(w.gross / x.revenue)}, EBITDA margin ${pct(w.ebitda / x.revenue)}, net margin ${pct(w.net / x.revenue)}.`, [
          step('Gross profit is revenue less the cost of the goods.', `(${$(x.revenue)} - ${$(x.cogs)}) / ${$(x.revenue)} = ${pct(w.gross / x.revenue)}`),
          step('Take off SG&A to get EBITDA.', `(${$(w.gross)} - ${$(x.opex)}) / ${$(x.revenue)} = ${pct(w.ebitda / x.revenue)}`),
          step(`Take off depreciation, interest and taxes to get net income of ${$(w.net)}.`, `${$(w.net)} / ${$(x.revenue)} = ${pct(w.net / x.revenue)}`),
        ], 'A margin is always a share of revenue.', `Out of every dollar of sales, ${n((w.gross / x.revenue) * 100)} cents are left after making the goods, ${n((w.ebitda / x.revenue) * 100)} after running the company, and ${n((w.net / x.revenue) * 100)} for the shareholders.`),
      };
    }
    // Two years. Level 2 asks how far the margin moved, level 3 how much of the new sales was kept.
    const x = draw(rng, (r) => {
      const r0 = r.pick([200, 250, 400, 500, 600, 800]), r1 = r0 * r.pick([1.1, 1.2, 1.25, 1.5]), m0 = r.step(0.1, 0.3, 0.01), m1 = m0 + r.pick([-0.03, -0.02, 0.02, 0.03, 0.04]);
      return { r0, r1, e0: r0 * m0, e1: r1 * m1, m0, m1, kept: (r1 * m1 - r0 * m0) / (r1 - r0) };
    }, (v) => whole(v.r1, v.e0, v.e1, v.kept * 100, ((v.e1 + (v.r1 - v.r0) * v.kept) / (2 * v.r1 - v.r0)) * 1000) && v.kept > 0.02 && v.kept < 0.5);
    const move = x.m1 - x.m0, growth = x.r1 / x.r0 - 1, profit = x.e1 / x.e0 - 1, next = x.r1 + (x.r1 - x.r0), eNext = x.e1 + (x.r1 - x.r0) * x.kept, up = move > 0;
    const table: Block = { type: 'table', title: name, head: ['$ in millions', 'Last year', 'This year'], rows: [['Revenue', x.r0, x.r1], ['EBITDA', x.e0, x.e1]], decimals: 0 };
    if (level === 2) return {
      kind: 'number', prompt: rng.pick([`Sales at ${name} are up ${pct(growth)}. Is it a better business than it was a year ago? Work out how far its EBITDA margin moved.`, `The owner of ${name} says it was a great year. What happened to the EBITDA margin?`, `Did ${name} keep more or less of each dollar of sales than last year?`]), show: [table],
      fields: [
        blank('now', 'EBITDA margin this year', x.m1, 'pct', { traps: [trap(x.m0, 'That is last year’s margin.'), trap(x.e1 / x.r0, 'You divided by last year’s revenue. Use the revenue of the same year.')] }),
        blank('move', 'Change in the margin, in percentage points', move, 'pct', { traps: [trap(profit, `That is how much EBITDA grew. The question is how far the margin moved.`), trap(x.m1 / x.m0 - 1, `You took the percentage change of the margin. From ${pct(x.m0)} to ${pct(x.m1)} is a move of ${points(move)}.`), trap(-move, up ? 'Right size, wrong direction. The margin went up.' : 'Right size, wrong direction. The margin went down.')] }),
      ],
      hints: ['Work out the margin for each year first: EBITDA over that year’s revenue.', 'Then subtract one margin from the other. The answer is in points.'],
      solution: solution(`The margin went from ${pct(x.m0)} to ${pct(x.m1)}, ${up ? 'up' : 'down'} ${points(move)}.`, [
        step('Last year’s margin.', `${$(x.e0)} / ${$(x.r0)} = ${pct(x.m0)}`), step('This year’s margin.', `${$(x.e1)} / ${$(x.r1)} = ${pct(x.m1)}`),
        step(up ? `EBITDA grew ${pct(profit)} on ${pct(growth)} more sales, so more of each dollar was kept.` : `Sales grew ${pct(growth)} and EBITDA ${profit < 0 ? 'fell' : 'grew only'} ${pct(Math.abs(profit))}, so less of each dollar was kept.`, `${pct(x.m1)} - ${pct(x.m0)} = ${up ? '' : '-'}${points(move)}`),
      ], 'Compare margins by subtracting them, and say the answer in percentage points.', `EBITDA margin ${up ? 'widened' : 'narrowed'} by ${points(move)}, from ${pct(x.m0)} to ${pct(x.m1)}, ${up ? 'because profit grew faster than sales' : 'because costs grew faster than sales'}.`),
    };
    return {
      kind: 'number', prompt: rng.pick([`How much of each new dollar of sales did ${name} turn into EBITDA? And if next year brings the same amount of new sales, kept at the same rate, what will the EBITDA margin be?`, `${name} added sales this year. What share of the new sales reached EBITDA? Then add the same amount of sales again at that rate: what is the margin next year?`]), show: [table],
      fields: [
        blank('kept', 'Share of new sales that became EBITDA', x.kept, 'pct', { traps: [trap(x.m1, 'That is the margin on all sales. Look only at what was added.'), trap(profit, 'That is how much EBITDA grew. Divide the new EBITDA by the new sales.'), trap(move, 'That is how far the margin moved.')] }),
        blank('next', 'EBITDA margin next year', eNext / next, 'pct', { traps: [trap(x.kept, 'That is the rate on the new sales alone. Last year’s sales are still there at the old margin.'), trap(x.m1 + move, 'You moved the margin by the same number of points again. The new sales are a smaller share of a bigger total, so it moves less.')] }),
      ],
      hints: ['Take the change in EBITDA and divide it by the change in revenue.', `Next year’s revenue is ${$(next)}. Next year’s EBITDA is this year’s, plus the new sales times the share you just found.`],
      solution: solution(`${pct(x.kept)} of the new sales became EBITDA. At that rate, next year’s margin is ${pct(eNext / next)}.`, [
        step('Divide the EBITDA that was added by the sales that were added.', `(${$(x.e1)} - ${$(x.e0)}) / (${$(x.r1)} - ${$(x.r0)}) = ${pct(x.kept)}`),
        step('Add the same sales again, at that rate.', `${$(x.e1)} + ${$(x.r1 - x.r0)} * ${pct(x.kept)} = ${$(eNext, 1)}`),
        step('Divide by next year’s sales.', `${$(eNext, 1)} / ${$(next)} = ${pct(eNext / next)}`),
      ], 'The margin on new sales pulls the whole margin toward it, a little more each year.', `Its incremental margin was ${pct(x.kept)}, ${x.kept > x.m1 ? 'above' : 'below'} the ${pct(x.m1)} it makes overall, so as it grows the overall margin ${x.kept > x.m1 ? 'rises' : 'falls'}.`),
      seconds: 110,
    };
  }),

  drill('acct.is/what-moved', 'Why did the margin move?', [2, 3], (rng, level) => {
    const name = maker(rng), tilt = rng.pick([-1, 1]);
    const x = draw(rng, (r) => {
      const r0 = r.pick([200, 300, 400, 500]), r1 = r0 * r.pick([1.1, 1.2, 1.25]), g0 = r.step(0.35, 0.55, 0.05), s0 = r.step(0.15, 0.3, 0.05);
      const big = r.pick([0.02, 0.03, 0.04]), small = r.pick([0.01, 0.02]);
      // Level 2 moves one line. Level 3 moves both, in opposite directions, so the total hides what happened.
      const byGoods = r.chance(0.5), dg = level === 3 ? tilt * (byGoods ? big : small) : byGoods ? tilt * big : 0, ds = level === 3 ? tilt * (byGoods ? small : big) : byGoods ? 0 : -tilt * big;
      const one: Lines = { revenue: r0, cogs: r0 * (1 - g0), opex: r0 * s0, da: r.step(10, 20, 1), interest: r.step(4, 10, 1) }, two: Lines = { revenue: r1, cogs: r1 * (1 - g0 - dg), opex: r1 * (s0 + ds), da: 0, interest: 0 };
      two.da = Math.round(one.da * (tilt < 0 ? 1.6 : 0.8)); two.interest = Math.round(one.interest * (tilt < 0 ? 1.5 : 0.7));
      return { one, two, g0, s0, dg, ds, byGoods, move: dg - ds };
    }, (v) => { const now = work(v.one).ebitda / v.one.revenue; return whole(v.one.cogs, v.one.opex, v.two.cogs, v.two.opex, v.two.revenue) && Math.abs(v.move) > 0.005 && now > 0.1 && now < 0.36; });
    const { one, two, g0, s0, dg, ds, byGoods, move } = x, m0 = g0 - s0, m1 = m0 + move, up = move > 0, table = twoYears(name, [one, two]), was = (v: number, to: number) => `${pct(v)} to ${pct(to)}`;
    const goodsWhy = dg ? `Gross margin went from ${was(g0, g0 + dg)}.` : `Gross margin is ${pct(g0)} in both years, so the goods took the same share of sales.`, officeWhy = ds ? `SG&A went from ${was(s0, s0 + ds)} of sales.` : `SG&A is ${pct(s0)} of sales in both years.`;
    const steps = [step(`Gross margin: ${pct(g0)} last year, ${pct(g0 + dg)} this year.`, `${$(two.revenue - two.cogs)} / ${$(two.revenue)} = ${pct(g0 + dg)}`), step(`SG&A as a share of sales: ${pct(s0)} last year, ${pct(s0 + ds)} this year.`, `${$(two.opex)} / ${$(two.revenue)} = ${pct(s0 + ds)}`), step('The change in EBITDA margin is the change in the first, less the change in the second.', `${pct(m1)} - ${pct(m0)} = ${up ? '' : '-'}${points(move)}`)];
    const below = tilt < 0 ? 'Depreciation and interest jumped' : 'Depreciation and interest came down', belowWhy = 'Both sit below EBITDA, so they cannot move its margin.';
    const hints = ['Turn each line into a share of that year’s sales, then compare the two years.', 'Only the lines above EBITDA can move the EBITDA margin.'];
    if (level === 2) return {
      kind: 'choice', prompt: `At ${name}, the EBITDA margin went from ${was(m0, m1)}. What did it?`, show: [table],
      options: options(
        byGoods ? (up ? 'The goods took a smaller share of sales' : 'The goods took a bigger share of sales') : up ? 'SG&A took a smaller share of sales' : 'SG&A took a bigger share of sales', byGoods ? goodsWhy : officeWhy,
        [[byGoods ? (up ? 'SG&A took a smaller share of sales' : 'SG&A took a bigger share of sales') : up ? 'The goods took a smaller share of sales' : 'The goods took a bigger share of sales', `${byGoods ? officeWhy : goodsWhy} The dollars rose only because sales did.`], [below, belowWhy], [up ? 'Sales grew' : 'Sales did not grow enough', 'Growth alone does not move a margin. If every cost keeps its share of sales, the margin stays where it was.']],
      ),
      hints, solution: solution(byGoods ? `The cost of the goods. ${goodsWhy}` : `SG&A. ${officeWhy}`, steps, 'To find what moved a margin, turn every line into a share of sales.', `I would put both years on a percent-of-sales basis. ${byGoods ? goodsWhy : officeWhy} ${byGoods ? officeWhy : goodsWhy}`), seconds: 75,
    };
    const say = (g: number, s: number) => `Gross margin ${g > 0 ? 'rose' : 'fell'} ${points(g)}, and SG&A ${s > 0 ? 'rose' : 'fell'} ${points(s)} as a share of sales`;
    return {
      kind: 'choice', prompt: `At ${name}, the EBITDA margin went from ${was(m0, m1)}. What happened underneath?`, show: [table],
      options: options(say(dg, ds), `Together that is ${points(move)} ${up ? 'more' : 'less'} EBITDA margin.`, [
        [say(-dg, -ds), 'The sizes are right and both directions are wrong. That would move the EBITDA margin the other way.'],
        [say(ds, dg), 'You have the two lines the wrong way round.'],
        [`Gross margin ${up ? 'rose' : 'fell'} ${points(move)}, and SG&A kept the same share of sales`, `That gives the right EBITDA margin. Check the lines above it, though: gross margin went from ${was(g0, g0 + dg)}.`],
      ]),
      hints, solution: solution(`${say(dg, ds)}.`, steps, 'Two moves in opposite directions can hide inside a margin that looks steady.', `EBITDA margin is ${up ? 'up' : 'down'} ${points(move)}, but that is two things. ${goodsWhy} ${officeWhy}`), seconds: 90,
    };
  }),

  drill('acct.is/price-or-cost', 'A price rise or a cost cut', [1, 2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 1) {
      const x = draw(rng, (r) => { const revenue = r.pick([100, 200, 250, 300, 400, 500, 800, 1000]), margin = r.pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25]), rise = r.step(0.01, 0.06, 0.01); return { revenue, margin, rise, ebitda: revenue * margin, more: revenue * rise, growth: rise / margin }; }, (v) => whole(v.ebitda, v.more, v.growth * 100) && v.growth >= 0.1);
      return {
        kind: 'number', prompt: `${name} raises its prices by ${pct(x.rise)}. It sells just as much as before, and its costs do not change. What is its new EBITDA, and how much has EBITDA grown?`,
        show: [facts([fact('Revenue', x.revenue, 'usdm', 0), fact('EBITDA', x.ebitda, 'usdm', 0)])],
        fields: [
          blank('ebitda', 'New EBITDA', x.ebitda + x.more, 'usdm', { traps: [trap(x.ebitda * (1 + x.rise), `You raised EBITDA by ${pct(x.rise)}. The price rise applies to all ${$(x.revenue)} of revenue, and no cost goes up with it.`), trap(x.more, 'That is how much EBITDA goes up. Add what it was before.')] }),
          blank('growth', 'Growth in EBITDA', x.growth, 'pct', { traps: [trap(x.rise, 'That is the price rise. Compare the extra EBITDA with the EBITDA it had.'), trap(x.more / (x.ebitda + x.more), 'You divided by the new EBITDA. Growth is measured from the old one.')] }),
        ],
        hints: ['How many more dollars come in? Does anything more go out?', `${pct(x.rise)} of ${$(x.revenue)} is extra revenue, and all of it is profit.`],
        solution: solution(`EBITDA goes to ${$(x.ebitda + x.more)}, up ${pct(x.growth)}.`, [
          step('The price rise applies to all of revenue.', `${$(x.revenue)} * ${pct(x.rise)} = ${$(x.more)}`), step('No cost goes up with it, so all of it lands in EBITDA.', `${$(x.ebitda)} + ${$(x.more)} = ${$(x.ebitda + x.more)}`), step('Compare it with where EBITDA started.', `${$(x.more)} / ${$(x.ebitda)} = ${pct(x.growth)}`),
        ], 'Divide the price rise by the margin: that is how much profit grows, if no customer leaves.', `A ${pct(x.rise)} price rise is ${$(x.more)} on ${$(x.revenue)} of sales, and with volume and costs flat all of it is profit. On ${$(x.ebitda)} of EBITDA that is ${pct(x.growth)} growth. The real question is how many customers leave.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const x = draw(rng, (r) => { const by = r.pick([0.04, 0.05, 0.1]), after = r.step(0.1, 0.4, 0.05), margin = after * (1 + by) - by, goods = r.step(0.3, 0.7, 0.1), revenue = r.pick([200, 400, 500, 600, 800, 1000]); return { by, after, margin, goods, revenue, office: 1 - goods - margin }; }, (v) => whole(v.revenue * v.margin, v.revenue * v.goods, v.revenue * v.goods * v.by) && v.office > 0.09 && v.office < 0.36 && v.margin > 0.04 && v.margin < 0.32);
      const cogs = x.revenue * x.goods, opex = x.revenue * x.office, ebitda = x.revenue * x.margin, more = x.revenue * x.by, saved = cogs * x.by, cut = x.margin + x.goods * x.by, better = (ebitda + more) / (x.revenue + more) > cut;
      return {
        kind: 'number', prompt: `${name} can raise its prices by ${pct(x.by)} or cut the cost of its goods by ${pct(x.by)}. It would sell the same amount either way. What is its EBITDA margin after each?`,
        show: [facts([fact('Revenue', x.revenue, 'usdm', 0), fact('Cost of goods sold', cogs, 'usdm', 0), fact('SG&A', opex, 'usdm', 0)])],
        fields: [
          blank('price', 'Margin after the price rise', x.after, 'pct', { traps: [trap(x.margin + x.by, `You divided by the old revenue. The price rise makes revenue ${$(x.revenue + more)}, so divide by that.`), trap(x.margin, 'That is the margin today.')] }),
          blank('cost', 'Margin after the cost cut', cut, 'pct', { traps: [trap(x.margin + x.by, `You took ${pct(x.by)} of revenue. The cut is ${pct(x.by)} of the cost of the goods, which is a smaller number.`), trap(x.margin, 'That is the margin today.')] }),
        ],
        hints: [`EBITDA today is ${$(ebitda)}. Work out how many dollars each choice adds.`, 'A price rise makes revenue bigger too, so the margin has a bigger number under it. A cost cut leaves revenue alone.'],
        solution: solution(`${pct(x.after)} after the price rise and ${pct(cut)} after the cost cut. The price rise adds ${$(more)} of EBITDA and the cost cut adds ${$(saved)}.`, [
          step('EBITDA today.', `${$(x.revenue)} - ${$(cogs)} - ${$(opex)} = ${$(ebitda)}`),
          step(`The price rise adds ${pct(x.by)} of revenue, to EBITDA and to revenue.`, `(${$(ebitda)} + ${$(more)}) / (${$(x.revenue)} + ${$(more)}) = ${pct(x.after)}`),
          step(`The cost cut saves ${pct(x.by)} of the cost of the goods, and revenue stays the same.`, `(${$(ebitda)} + ${$(saved)}) / ${$(x.revenue)} = ${pct(cut)}`),
        ], 'The same percentage is worth more on price than on cost, because revenue is the bigger number.', `Price, if customers stay. ${pct(x.by)} on ${$(x.revenue)} of revenue is ${$(more)}, against ${$(saved)} from the same cut in the cost of goods. ${better ? 'The margin ends up higher as well.' : 'The margins come out closer, because the price rise lifts revenue too.'} A cost cut is safer, because no customer has to agree to it.`),
        seconds: 110,
      };
    }
    const rise = rng.chance(0.5);
    const x = draw(rng, (r) => { const price = r.pick([10, 12, 15, 20, 24, 25, 30, 40, 45, 50, 60, 75, 80, 90, 100, 120]), cost = r.int(Math.ceil(price * 0.4), Math.floor(price * 0.85)), by = r.int(Math.ceil(price * 0.04), Math.floor(price * 0.2)), keep = price - cost, after = rise ? keep + by : keep - by; return { price, cost, by, keep, after, units: r.pick([2, 4, 5, 6, 8, 10]), share: Math.abs(keep / after - 1) }; }, (v) => whole(v.share * 100, (v.units * v.keep * 100) / v.after) && v.after > 0 && v.share >= 0.05 && v.share <= 0.5);
    const p1 = rise ? x.price + x.by : x.price - x.by, units1 = (x.units * x.keep) / x.after, bigChange = x.by / x.keep;
    return {
      kind: 'number',
      prompt: rise ? `${name} sells one product and wants to raise its price from $${x.price} to $${p1}. Some customers will leave. What share of its volume can it lose before it earns less than today?` : `A rival has cut its price, and ${name} thinks about matching it, going from $${x.price} to $${p1}. How much more would it have to sell to earn what it earns today?`,
      show: [facts([fact('Price today', x.price, 'usd', 0), fact('Cost to make each one', x.cost, 'usd', 0), fact('Sold each year', `${x.units}m units`), fact('Other costs', 'do not change with volume')])],
      fields: [blank('share', rise ? 'Volume it can lose' : 'Extra volume it needs', x.share, 'pct', { traps: [
        trap(x.by / x.price, `That is the change in price. Look at what it keeps on each one, which is $${x.keep} today.`),
        trap(bigChange, rise ? `You compared the $${x.by} with the $${x.keep} it keeps today. After the rise it keeps $${x.after} on each one, so divide by that.` : `You compared the $${x.by} with the $${x.keep} it keeps today. After the cut it only keeps $${x.after} on each one, so it needs more than that.`),
        trap(units1 / x.units, rise ? 'That is the share it has to keep. The rest is what it can lose.' : 'That is the new volume as a share of the old. Take off the 100% it already sells.'),
        trap(x.by / p1, 'You worked with the whole price. Making each one still costs money, so use what is left after that cost.'),
      ] })],
      hints: [`Each one sold leaves $${x.keep} today. What does it leave at the new price?`, `Today it keeps ${x.units}m times $${x.keep}. How many does it need to sell at $${x.after} each to keep the same?`],
      solution: solution(rise ? `It can lose ${pct(x.share)} of its volume.` : `It needs to sell ${pct(x.share)} more.`, [
        step('What it keeps on each one today, after the cost of making it.', `$${x.price} - $${x.cost} = $${x.keep}`), step('What it keeps at the new price.', `$${p1} - $${x.cost} = $${x.after}`),
        step('The volume that earns the same total.', `${x.units}m * $${x.keep} / $${x.after} = ${n(units1, 2)}m`), step('Compare that with today.', rise ? `1 - ${n(units1, 2)} / ${x.units} = ${pct(x.share)}` : `${n(units1, 2)} / ${x.units} - 1 = ${pct(x.share)}`),
      ], rise ? 'It breaks even on volume when it loses the price rise divided by the new margin per unit.' : 'A price cut needs extra volume equal to the cut divided by the new margin per unit.', rise ? `It keeps $${x.keep} a unit today and $${x.after} after the rise, so it can lose ${pct(x.share)} of its volume and still earn the same. Then I would ask how many customers have somewhere else to go.` : `It keeps $${x.keep} a unit today and only $${x.after} after the cut, so it needs ${pct(x.share)} more volume just to stand still. Before matching the rival, I would ask how many customers it would lose by doing nothing.`),
      seconds: 100,
    };
  }),

  drill('acct.is/up-and-down', 'Between EBITDA and net income', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), t = rng.pick([0.2, 0.25, 0.25, 0.3, 0.4]);
    const x = draw(rng, (r) => { const ebitda = r.step(40, 300, 5), da = r.step(5, 60, 5), interest = r.step(5, 40, 5), gain = level === 3 ? r.step(5, 30, 5) : 0, ebit = ebitda - da, preTax = ebit - interest + gain; return { ebitda, da, interest, gain, ebit, preTax, net: preTax * (1 - t), mult: r.step(6, 12, 1) }; }, (v) => whole(v.net) && v.preTax >= 20 && v.ebit > v.interest && v.interest <= 0.3 * v.ebitda && v.gain !== v.da + v.interest);
    const { ebitda, da, interest, gain, ebit, preTax, net, mult } = x, left = 1 - t;
    if (level === 1) return {
      kind: 'number', prompt: rng.pick([`${name} has ${$(ebitda)} of EBITDA. What is its net income?`, `${name} earns ${$(ebitda)} of EBITDA. How much of it is left for the shareholders on the income statement?`, `“EBITDA is ${$(ebitda)}. Take me to net income.”`]),
      show: [facts([fact('Depreciation and amortization', da, 'usdm', 0), fact('Interest expense', interest, 'usdm', 0), fact('Tax rate', t, 'pct')])],
      fields: [blank('net', 'Net income', net, 'usdm', { traps: [
        trap(preTax, 'That is pre-tax income. The government still takes its share.'), trap(ebit * left - interest, 'You took interest off after tax. Interest is deductible, so it comes off before the tax is worked out.'), trap(ebit * left, 'You left out the interest.'),
        trap((ebitda - interest) * left, 'You left out the depreciation and amortization. It uses no cash, and it still lowers profit.'), trap(preTax * t, 'That is the tax. Net income is what is left after it.'),
      ] })],
      hints: ['Take off depreciation and amortization, then interest, then tax.', `Pre-tax income is ${$(preTax)}.`],
      solution: solution(`Net income is ${$(net)}.`, [step('Take off depreciation and amortization to get EBIT.', `${$(ebitda)} - ${$(da)} = ${$(ebit)}`), step('Take off interest to get pre-tax income.', `${$(ebit)} - ${$(interest)} = ${$(preTax)}`), step(`Tax takes ${pct(t)}, so ${pct(left)} is left.`, `${$(preTax)} * ${pct(left)} = ${$(net)}`)], 'From EBITDA down: D&A, interest, tax, in that order.', `EBITDA of ${n(ebitda)} less ${n(da)} of D&A is ${n(ebit)} of EBIT. Less ${n(interest)} of interest is ${n(preTax)} before tax, and at ${a(pct(t))} rate that leaves ${n(net)}.`),
      seconds: 40,
    };
    const wrongTax = net * (1 + t) - gain + interest + da, core = level === 3;
    return {
      kind: 'number',
      prompt: core ? `${name} reports ${$(net)} of net income. That includes a one-time gain on selling a building. What is its EBITDA without the gain, and what is the business worth at ${mult}x that?` : rng.pick([`${name} only discloses its net income, ${$(net)}. You need EBITDA for a multiple. What is it?`, `“Net income is ${$(net)}. What is EBITDA?”`, `A two-line summary of ${name} gives net income of ${$(net)} and a few notes. Work back up to EBITDA.`]),
      show: [facts([fact('Tax rate', t, 'pct'), core ? fact('Gain on the building, before tax', gain, 'usdm', 0) : null, fact('Interest expense', interest, 'usdm', 0), fact('Depreciation and amortization', da, 'usdm', 0)])],
      fields: [
        blank('ebitda', core ? 'EBITDA without the gain' : 'EBITDA', ebitda, 'usdm', { traps: [
          trap(wrongTax, `You added ${pct(t)} of net income for tax. The tax is ${pct(t)} of pre-tax income, and net income is the other ${pct(left)}, so divide by ${n(left, 2)}.`), trap(net - gain + interest + da, 'You left out the tax. Net income is after it, so go back to pre-tax income first.'),
          trap(ebit, 'That is EBIT. Depreciation and amortization still have to go back.'), core && trap(ebitda + gain, 'The gain is still in there. It came from selling a building, and the building cannot be sold again next year.'), core && trap(ebitda + 2 * gain, 'You added the gain. It already lifted net income, so it comes off.'), core && trap(net / left - gain / left + interest + da, 'You took the gain off as if it were after tax. It was given before tax, so take it off pre-tax income as it is.'),
        ] }),
        ...(core ? [blank('ev', `Value at ${mult}x`, ebitda * mult, 'usdm', { decimals: 0, traps: [trap((ebitda + gain) * mult, `The gain is still in the EBITDA. At ${mult}x it adds ${$(gain * mult)} of value that will not come back.`)] })] : []),
      ],
      hints: [`Net income is ${pct(left)} of pre-tax income. What is all of it?`, core ? 'Take the gain off pre-tax income. Then put back interest, and depreciation and amortization.' : 'Then put back interest, and after that depreciation and amortization.'],
      solution: solution(core ? `EBITDA is ${$(ebitda)}, worth ${$(ebitda * mult)} at ${mult}x.` : `EBITDA is ${$(ebitda)}.`, [
        step(`Net income is what is left after ${pct(t)} tax, so divide by ${n(left, 2)}.`, `${$(net)} / ${n(left, 2)} = ${$(preTax)}`), ...(core ? [step('Take out the gain. It will not happen again.', `${$(preTax)} - ${$(gain)} = ${$(preTax - gain)}`)] : []),
        step('Put back interest to get EBIT.', `${$(preTax - gain)} + ${$(interest)} = ${$(ebit)}`), step('Put back depreciation and amortization.', `${$(ebit)} + ${$(da)} = ${$(ebitda)}`), ...(core ? [step('Then the multiple.', `${$(ebitda)} * ${mult}x = ${$(ebitda * mult)}`)] : []),
      ], core ? 'Take one-time gains out before you put a multiple on anything.' : 'Going up from net income, divide by one minus the tax rate first.', core ? `I gross net income up for tax to get ${n(preTax)}, take out the ${n(gain)} gain because it will not repeat, and add back interest and D&A. That is ${n(ebitda)} of EBITDA.` : `I divide net income by one minus the tax rate, which gives ${n(preTax)} before tax. Adding back ${n(interest)} of interest and ${n(da)} of D&A gives EBITDA of ${n(ebitda)}.`),
      seconds: core ? 100 : 60,
    };
  }),

  drill('acct.is/sales-fall', 'When sales fall', [2, 3], (rng, level) => {
    const drop = rng.pick([0.05, 0.1, 0.2]);
    if (level === 2) {
      const [who, moves, stays, shares, margins] = rng.pick<[string, string, string, number[], number[]]>([
        ['hotel chain', 'Laundry, breakfast and booking fees', 'Buildings, front desk and head office', [0.2, 0.3, 0.4], [0.2, 0.25, 0.3]], ['parts distributor', 'Parts and freight', 'Warehouses and head office', [0.7, 0.75, 0.8], [0.05, 0.08, 0.1]],
        ['restaurant group', 'Food and hourly staff', 'Rent, managers and head office', [0.5, 0.6], [0.1, 0.12, 0.15]], ['printing company', 'Paper, ink and shipping', 'Press crews, buildings and head office', [0.4, 0.5, 0.6], [0.1, 0.15]], ['trucking company', 'Fuel, tolls and drivers paid by the mile', 'Yards, dispatchers and head office', [0.5, 0.6, 0.7], [0.1, 0.15]],
      ]);
      const x = draw(rng, (r) => { const revenue = r.step(100, 1000, 50), share = r.pick(shares), ebitda = revenue * r.pick(margins); return { revenue, moving: revenue * share, ebitda, fixed: revenue - revenue * share - ebitda, share }; }, (v) => whole(v.moving, v.ebitda, v.fixed, v.revenue * drop, v.moving * drop) && v.fixed > 0.1 * v.revenue && (v.revenue - v.moving) * drop < v.ebitda && whole((((v.revenue - v.moving) * drop) / v.ebitda) * 200));
      const lost = (x.revenue - x.moving) * drop, after = x.ebitda - lost, fall = lost / x.ebitda;
      return {
        kind: 'number', prompt: `Sales at a ${who} fall by ${pct(drop)} next year. What is EBITDA then, and how far has it fallen?`,
        show: [{ type: 'table', head: ['$ in millions', 'This year', 'When sales fall'], rows: [['Revenue', x.revenue, `falls ${pct(drop)}`], [moves, x.moving, 'falls with sales'], [stays, x.fixed, 'stays the same']], decimals: 0 }],
        fields: [
          blank('after', 'EBITDA next year', after, 'usdm', { traps: [trap(x.ebitda * (1 - drop), `You took ${pct(drop)} off EBITDA. Some costs stay the same when sales shrink, so EBITDA falls by more.`), trap(x.ebitda - x.revenue * drop, 'You kept every cost where it was. Costs that move with sales fall too.'), trap(x.ebitda, 'That is this year’s EBITDA.')] }),
          blank('fall', 'Fall in EBITDA', fall, 'pct', { traps: [trap(drop, 'That is the fall in sales. Some costs stay the same, so profit falls faster than sales.'), trap(lost / after, 'You divided by next year’s EBITDA. Measure from this year.')] }),
        ],
        hints: ['Take each line on its own. Which ones shrink?', `Lost sales are ${$(x.revenue * drop)}. The company saves ${pct(x.share)} of that in costs that move with sales.`],
        solution: solution(`EBITDA falls to ${$(after)}, down ${pct(fall, 1)}.`, [
          step('EBITDA this year.', `${$(x.revenue)} - ${$(x.moving)} - ${$(x.fixed)} = ${$(x.ebitda)}`), step(`Sales and the costs that move with them both fall ${pct(drop)}. The rest stay.`, `${$(x.revenue * (1 - drop))} - ${$(x.moving * (1 - drop))} - ${$(x.fixed)} = ${$(after)}`), step('Compare it with this year.', `${$(lost)} / ${$(x.ebitda)} = ${pct(fall, 1)}`),
        ], 'The more of its costs stay the same, the harder a company’s profit swings when sales move.', `Sales drop ${pct(drop)}, and EBITDA drops ${pct(fall, 1)}, because ${$(x.fixed)} of the costs do not move. That is operating leverage. It works the same way going up.`),
        seconds: 90,
      };
    }
    if (rng.chance(0.5)) {
      // Two companies that look the same until sales move.
      const x = draw(rng, (r) => { const revenue = r.step(200, 1000, 50), ebitda = revenue * r.pick([0.08, 0.1, 0.12]), high = r.pick([0.6, 0.7, 0.75]), low = r.pick([0.2, 0.3]); return { revenue, ebitda, high, low }; }, (v) => whole(v.ebitda, v.revenue * v.high, v.revenue * v.low, v.revenue * drop * (1 - v.high) * 2, v.revenue * drop * (1 - v.low) * 2) && v.revenue * drop * (1 - v.low) < v.ebitda * 1.5);
      const [steady, swingy] = rng.pick([['A distributor', 'A hotel chain'], ['A staffing company', 'A theme park'], ['A furniture maker', 'A chain of gyms'], ['A travel agency', 'A ski resort']]), end = (share: number) => x.ebitda - x.revenue * drop * (1 - share), col = (share: number) => [x.revenue, x.revenue * share, x.revenue * (1 - share) - x.ebitda, x.ebitda];
      const A = col(x.high), B = col(x.low), neg = end(x.low) < 0;
      return {
        kind: 'number', prompt: `${steady} and ${swingy.toLowerCase()} have the same sales and the same EBITDA. Sales fall ${pct(drop)} at both. What is each one’s EBITDA then?`,
        show: [{ type: 'table', head: ['$ in millions', steady, swingy], rows: [['Revenue', A[0], B[0]], ['Costs that move with sales', A[1], B[1]], ['Costs that stay the same', A[2], B[2]], ['EBITDA', A[3], B[3]]], decimals: 0, totals: [3] }],
        fields: [
          blank('steady', steady, end(x.high), 'usdm', { traps: [trap(x.ebitda * (1 - drop), 'You shrank EBITDA by the same percentage as sales. The costs that stay the same do not shrink.'), trap(x.ebitda - x.revenue * drop, 'You kept every cost where it was. The costs that move with sales fall too.')] }),
          blank('swingy', swingy, end(x.low), 'usdm', { traps: [trap(x.ebitda * (1 - drop), 'You shrank EBITDA by the same percentage as sales. The costs that stay the same do not shrink.'), trap(x.ebitda - x.revenue * drop, 'You kept every cost where it was. The costs that move with sales fall too.')] }),
        ],
        hints: [`Both lose ${$(x.revenue * drop)} of sales. How much cost goes away with it at each one?`, 'Lost EBITDA is the lost sales, less the costs that fall with them.'],
        solution: solution(`${steady} makes ${$(end(x.high))}. ${swingy} ${neg ? `loses ${$(-end(x.low))}` : end(x.low) === 0 ? 'makes nothing' : `makes ${$(end(x.low))}`}.`, [
          step(`Both lose ${pct(drop)} of sales.`, `${$(x.revenue)} * ${pct(drop)} = ${$(x.revenue * drop)}`), step(`${steady} saves ${pct(x.high)} of that in costs, so it loses ${pct(1 - x.high)}.`, `${$(x.ebitda)} - ${$(x.revenue * drop)} * ${pct(1 - x.high)} = ${$(end(x.high))}`), step(`${swingy} saves only ${pct(x.low)}, so it loses ${pct(1 - x.low)}.`, `${$(x.ebitda)} - ${$(x.revenue * drop)} * ${pct(1 - x.low)} = ${$(end(x.low))}`),
        ], 'Two companies with the same EBITDA can carry very different risk. Look at which costs move.', `They look the same today, but ${swingy.toLowerCase()} has mostly fixed costs. A ${pct(drop)} fall in sales takes ${$(x.ebitda - end(x.low))} off its EBITDA and only ${$(x.ebitda - end(x.high))} off the other one. I would lend it less and expect a lower multiple.`),
        seconds: 110,
      };
    }
    const name = companyName(rng);
    const x = draw(rng, (r) => { const revenue = r.pick([100, 200, 300, 400, 500, 800]), share = r.step(0.2, 0.7, 0.1), ebitda = revenue * r.step(0.15, 0.3, 0.05), interest = ebitda * r.pick([0.2, 0.25, 0.4, 0.5, 0.6]); return { revenue, share, ebitda, interest, fall: (ebitda - interest) / ((1 - share) * revenue) }; }, (v) => whole(v.revenue * v.share, v.ebitda, v.interest, v.fall * 100) && v.fall < 0.5 && v.fall >= 0.05 && 1 - v.share - v.ebitda / v.revenue > 0.05);
    const room = x.ebitda - x.interest, fixed = x.revenue * (1 - x.share) - x.ebitda, keep = 1 - x.share;
    return {
      kind: 'number', prompt: `A lender asks how much bad news ${name} can take. How far could sales fall before EBITDA only just pays the interest?`,
      show: [facts([fact('Revenue', x.revenue, 'usdm', 0), fact('Costs that move with sales', x.revenue * x.share, 'usdm', 0), fact('Costs that stay the same', fixed, 'usdm', 0), fact('Interest', x.interest, 'usdm', 0)])],
      fields: [blank('fall', 'Fall in sales', x.fall, 'pct', { traps: [trap(room / x.revenue, 'You kept every cost where it was. Some of them fall with sales, so it can stand a bigger drop.'), trap(1 - x.interest / x.ebitda, 'That is how far EBITDA can fall. Sales have to fall by less than that, because EBITDA falls faster.'), trap(x.ebitda / (keep * x.revenue), 'That is where EBITDA reaches zero. It has to stop at the interest.')] })],
      hints: [`EBITDA today is ${$(x.ebitda)}, so it can lose ${$(room)} and still pay the interest.`, `Each dollar of sales lost takes some costs with it. How many cents of EBITDA go?`],
      solution: solution(`Sales could fall ${pct(x.fall)}.`, [
        step('EBITDA today, and how much of it is spare after interest.', `${$(x.ebitda)} - ${$(x.interest)} = ${$(room)}`), step(`Costs that move are ${pct(x.share)} of sales, so each dollar of sales lost costs ${n(keep * 100)} cents of EBITDA.`, `${$(room)} / ${pct(keep)} = ${$(room / keep)}`), step('Compare that with sales today.', `${$(room / keep)} / ${$(x.revenue)} = ${pct(x.fall)}`),
      ], 'Spare EBITDA divided by the margin on each extra dollar of sales is how far sales can fall.', `It has ${$(room)} of EBITDA to spare after interest, and loses ${n(keep * 100)} cents on each dollar of lost sales. So sales can fall by ${$(room / keep)}, which is ${pct(x.fall)}.`),
      seconds: 110,
    };
  }),
];
