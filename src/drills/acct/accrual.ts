/** Accrual accounting: what counts this year, and what waits on the balance sheet until it does. */
import { list } from '~/core/fmt';
import { $, chain, companyName, drill, many, n, pct, spare, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, named, whole, type Card } from './_kit';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const m = (low: number, high: number, by = 1) => (r: Rng): string => $(r.step(low, high, by));

const REVENUE: Card[] = [
  [(r) => `${m(3, 30)(r)} of goods delivered on December 29. The customer pays in February.`, 'now', 'It was delivered this year, so it counts this year. When the cash comes does not matter.'],
  [(r) => `${m(2, 20)(r)} of cleaning done in December and billed in January`, 'now', 'The work was done this year. The bill only follows it.'],
  [(r) => `${m(2, 20)(r)} of gift cards sold last year and spent this year`, 'now', 'The store earned it when it handed over the goods, which was this year.'],
  [(r) => `${m(5, 40, 5)(r)} of tickets for a festival held in August. They were sold the year before.`, 'now', 'The show is what was sold, and it was held this year.'],
  [(r) => `This year’s ${m(10, 60, 5)(r)} of work on a bridge that takes three years. The state owns each part as it goes up.`, 'now', 'The customer owns the bridge as it is built, so revenue counts as the work is done.'],
  [(r) => `${m(5, 40, 5)(r)} of tickets sold in December for a show in March`, 'later', 'Nothing has been delivered. It is deferred revenue until the show.'],
  [(r) => `${m(5, 30, 5)(r)} deposit on a machine that will be delivered next year`, 'later', 'The company still owes the machine. It counts on delivery.'],
  [(r) => `${m(2, 20)(r)} of gift cards sold in December and not used yet`, 'later', 'The store still owes goods for them.'],
  [(r) => `${m(10, 60, 5)(r)} order signed in December, with nothing delivered and nothing paid`, 'later', 'A signature is a promise. It goes on none of the three statements yet.'],
  [(r) => `Next January to June of a one-year software contract. The customer paid all ${m(12, 48, 12)(r)} when it started this July.`, 'later', 'Those months have not happened yet, so that half is deferred revenue.'],
  [(r) => `${m(3, 30)(r)} of sales tax collected from shoppers`, 'never', 'The store holds it for the state and passes it on.'],
  [(r) => `${m(20, 100, 10)(r)} loan from a bank`, 'never', 'It has to be paid back. It goes on the balance sheet as debt.'],
  [(r) => `${m(20, 100, 10)(r)} raised by selling new shares`, 'never', 'Owners put it in. It goes straight to equity.'],
  [(r) => `${m(2, 15)(r)} gain on an old factory, at a company that makes shoes`, 'never', 'It is a gain. Revenue comes from what the company does for a living.'],
  [(r) => `${m(40, 90, 10)(r)} that shoppers paid for other sellers’ goods on a website. The site keeps a fee and passes this on.`, 'never', 'The site never owned the goods. Only its fee is revenue.'],
];
const REVENUE_EASY = new Set([0, 1, 3, 5, 6, 7, 10, 11, 12]);

const BOXES: Card[] = [
  [(r) => `Customers paid you ${m(5, 40, 5)(r)} for a year of service that starts in January`, 'def', 'Cash came first and the work comes later. You owe the service.'],
  [(r) => `You own a building. A tenant paid you ${m(2, 12)(r)} in December for January’s rent.`, 'def', 'You have the cash and owe a month of space.'],
  [(r) => `You run a school. Students paid ${m(10, 50, 5)(r)} for a term that starts next month.`, 'def', 'You have the cash and owe the teaching.'],
  [(r) => `You finished ${m(3, 25)(r)} of repairs in December. The customers have 30 days to pay.`, 'rec', 'The work is done and the cash comes later. The customers owe you.'],
  [(r) => `You run a law firm. It will bill clients in January for ${m(4, 30)(r)} of work done in December.`, 'rec', 'The work is done, so it is earned, even before the bill goes out.'],
  [(r) => `A shop took ${m(5, 30)(r)} of your goods and will pay in 60 days`, 'rec', 'You delivered and wait for the money.'],
  [(r) => `You paid ${m(2, 15)(r)} in November for a trade show in May`, 'pre', 'Cash went first and the benefit comes later. The show is owed to you.'],
  [(r) => `You paid ${m(6, 24, 6)(r)} on December 31 for a year of insurance`, 'pre', 'None of the cover has been used yet, so all of it is an asset.'],
  [(r) => `You paid a cleaning company ${m(2, 12)(r)} in December for its work in January`, 'pre', 'You have paid and the work is still to come.'],
  [(r) => `You used ${m(2, 12)(r)} of electricity in December. The bill comes in January.`, 'acc', 'It was used this year, so it is this year’s cost. The cash goes later.'],
  [(r) => `Staff earned ${m(10, 50, 5)(r)} of bonuses this year, to be paid in February`, 'acc', 'They earned it this year. You owe it to them.'],
  [(r) => `Lawyers did ${m(1, 9)(r)} of work for you in December and have not billed you`, 'acc', 'The work is done, so it is a cost, with or without a bill.'],
  [(r) => `You signed a contract for ${m(20, 80, 10)(r)} of steel, to be delivered in March`, 'none', 'Neither side has done anything yet, so nothing is booked.'],
  [(r) => `You paid ${m(20, 80, 10)(r)} for a machine that will last ten years`, 'none', 'That is property and equipment. A prepaid expense covers a service or a period you have paid for ahead.'],
  [(r) => `You paid back ${m(20, 80, 10)(r)} of a loan`, 'none', 'It is neither a cost nor paid ahead. Debt goes down with cash.'],
];

const YEARLY: [last: string, what: string][] = [['Software', 'a software subscription'], ['Security', 'guards at its warehouses'], ['Facility Services', 'cleaning'], ['Data', 'a data feed'], ['Elevator', 'looking after its elevators'], ['Catering', 'catering']];
const BUNDLES: [last: string, item: string, buyer: string][] = [['Medical Supply', 'set of scanners', 'A hospital group'], ['Machine Works', 'press', 'A car maker'], ['Systems', 'server room', 'A bank'], ['Elevator', 'set of elevators', 'A landlord'], ['Controls', 'control system', 'A water company']];
const year = 'The year ends on December 31.';

export const drills: Drill[] = [
  drill('acct.accrual/this-year', 'How much counts this year?', [1, 2, 3], (rng, level) => {
    if (level === 1) {
      const [last, what] = rng.pick(YEARLY), name = named(rng, last), at = rng.int(1, 11), months = 12 - at, per = rng.pick([0.5, 1, 1.5, 2, 2.5, 3, 4, 5]), price = per * 12, first = rng.chance(0.65), revenue = per * months, rest = price - revenue;
      return {
        kind: 'number', prompt: `${name} signs a customer for one year of ${what}, at ${$(price)}. It starts on ${MONTHS[at]} 1, and the customer pays ${first ? 'all of it that day' : 'all of it when the twelve months are over'}. ${year} How much revenue counts this year, and what does the balance sheet show at year end?`,
        fields: [
          blank('revenue', 'Revenue this year', revenue, 'usdm', { traps: [trap(price, 'That is the whole contract. Only the months that have passed count.'), !first && trap(0, 'No cash has come in yet, but the work is done, so it counts.'), spare(per * (months - 1), `Count the months again. ${MONTHS[at]} counts too.`), spare(per * (months + 1), `Count the months again, starting with ${MONTHS[at]}.`), trap(rest, 'Those are the months that fall in next year.')] }),
          first ? blank('left', 'Deferred revenue at year end', rest, 'usdm', { traps: [trap(price, 'Take off the part that is earned already.'), trap(revenue, 'That part is earned. Deferred revenue is the part the company still owes.'), trap(0, 'The customer has paid for months that have not happened. The company owes that service.')] }) : blank('left', 'What the customer owes at year end', revenue, 'usdm', { traps: [trap(price, 'The customer only owes for the months that have passed.'), trap(rest, 'Those months have not happened, so nobody owes anything for them yet.'), trap(0, 'The work is done and not paid for, so the customer owes it.')] }),
        ],
        hints: ['How much is one month worth? How many months fall in this year?', `One month is ${$(per)}. ${MONTHS[at]} 1 to December 31 is ${many(months, 'month')}.`],
        solution: solution(`Revenue is ${$(revenue)}. ${first ? `Deferred revenue is ${$(rest)}.` : `The customer owes ${$(revenue)}.`}`, [step('Find one month.', `${$(price)} / 12 = ${$(per)}`), step(`${MONTHS[at]} 1 to December 31 is ${many(months, 'month')}.`, `${months} * ${$(per)} = ${$(revenue)}`), first ? step('The rest is paid for and still owed to the customer as service.', `${$(price)} - ${$(revenue)} = ${$(rest)}`) : step('None of it has been paid yet, so the customer owes all that has been earned.')], 'Revenue counts as the work is done. The date the cash comes in does not matter.', `Of the twelve months, ${months} fall in this year, at ${$(per)} each, so ${$(revenue)} of revenue. ${first ? `The customer has paid for the rest already, so ${$(rest)} is deferred revenue, a liability.` : 'The customer has not paid yet, so the same amount is a receivable.'}`),
        seconds: 55,
      };
    }
    if (level === 2) {
      const name = companyName(rng, 'software'), extra = rng.chance(0.6), v = draw(rng, (r) => ({ a: r.int(3, 10), b: r.int(1, 6), c: r.int(5, 11), per: r.some([1, 1.5, 2, 2.5, 3, 4, 5, 6], 4) }), (x) => x.b < x.c), [pa, pb, pc, pd] = v.per;
      const earned = [pa * v.a, pb * (12 - v.b), pc * (12 - v.c)], revenue = earned[0] + earned[1] + earned[2], owed = [pb * v.b, pc * v.c, ...(extra ? [pd * 12] : [])], left = owed.reduce((s, x) => s + x, 0), cash = 12 * (pb + pc + (extra ? pd : 0));
      return {
        kind: 'number', prompt: `${name} sells software by the year. Each customer pays for twelve months ${extra ? 'up front, on the start date or before' : 'up front, on the start date'}. ${year} What is revenue this year, and what is deferred revenue at year end?`,
        show: [{ type: 'table', head: ['Contract', 'Starts', 'Price for 12 months'], rows: [['A', `${MONTHS[v.a]} 1, last year`, 12 * pa], ['B', `${MONTHS[v.b]} 1, this year`, 12 * pb], ['C', `${MONTHS[v.c]} 1, this year`, 12 * pc], ...(extra ? [['D', 'January 1, next year', 12 * pd]] : [])], decimals: 0, unit: 'usdm', note: extra ? 'Contract A was not renewed. Contract D was paid for this December.' : 'Contract A was not renewed.' }],
        fields: [
          blank('revenue', 'Revenue this year', revenue, 'usdm', { traps: [trap(cash, 'That is the cash that came in this year. Count the months that have passed.'), trap(revenue - earned[0], `You left out contract A. ${many(v.a, 'month')} of it fell in this year.`), trap(revenue - earned[0] + 12 * pa, 'Part of contract A was earned last year.'), trap(revenue - earned[0] + pa * (12 - v.a), `Contract A started in ${MONTHS[v.a]} of last year, so this year holds the months before ${MONTHS[v.a]}.`)] }),
          blank('left', 'Deferred revenue at year end', left, 'usdm', { traps: [extra && trap(left - 12 * pd, 'You left out contract D. The customer has paid and has had nothing yet.'), trap(revenue, 'That is what has been earned. Deferred revenue is what is still owed.'), trap(cash, 'That is all the cash that came in. Take off what has been earned.')] }),
        ],
        hints: ['For each contract, count the months that fall in this year.', `Contract A ran from ${MONTHS[v.a]} of last year to the end of ${MONTHS[v.a - 1]}, so ${many(v.a, 'month')} of it fell in this year.`],
        solution: solution(`Revenue is ${$(revenue)}, and deferred revenue is ${$(left)}.`, [
          step(`Contract A: ${many(v.a, 'month')} in this year, at ${$(pa)} a month. It is over, so nothing is left.`, `${v.a} * ${$(pa)} = ${$(earned[0])}`), step(`Contract B: ${many(12 - v.b, 'month')} earned, ${v.b} still owed.`, `${12 - v.b} * ${$(pb)} = ${$(earned[1])}, ${v.b} * ${$(pb)} = ${$(owed[0])}`), step(`Contract C: ${many(12 - v.c, 'month')} earned, ${v.c} still owed.`, `${12 - v.c} * ${$(pc)} = ${$(earned[2])}, ${v.c} * ${$(pc)} = ${$(owed[1])}`),
          ...(extra ? [step('Contract D: paid, and nothing done yet. All of it is owed.', `12 * ${$(pd)} = ${$(12 * pd)}`)] : []), step('Add what was earned.', `${chain(earned.map((x) => ['', x]))} = ${$(revenue)}`), step('Add what is still owed.', `${chain(owed.map((x) => ['', x]))} = ${$(left)}`),
        ], 'Count months, contract by contract. Months that have passed are revenue, and months paid for ahead are deferred revenue.', `I count the months of each contract that fall in this year. That gives revenue of ${$(revenue)}. The months customers have paid for that are still to come are ${$(left)} of deferred revenue. Cash was ${$(cash)}, which is a different number again.`),
        seconds: 130,
      };
    }
    const [last, item, buyer] = rng.pick(BUNDLES), name = named(rng, last), v = draw(rng, (r) => ({ thing: r.step(10, 80, 2), service: r.step(12, 72, 6), off: r.pick([0.1, 0.2, 0.25]), at: r.int(1, 10) }), (x) => { const per = (x.service * (1 - x.off)) / 36; return whole(x.thing * (1 - x.off) * 2, per * 20, per * (12 - x.at) * 2) && x.service <= 0.6 * x.thing; }), months = 12 - v.at, both = v.thing + v.service, price = both * (1 - v.off), part = v.thing * (1 - v.off), rest = v.service * (1 - v.off), per = rest / 36, now = per * months;
    return {
      kind: 'number', prompt: `${name} charges ${$(v.thing)} for a ${item} and ${$(v.service)} for three years of service, bought one at a time. ${buyer} buys both together for ${$(price)}, which is ${pct(v.off)} off. The ${item} is handed over on ${MONTHS[v.at]} 1, and the service starts that day. ${year} How much revenue counts this year?`,
      fields: [
        blank('thing', `For the ${item}`, part, 'usdm', { traps: [trap(v.thing, 'That is the full price, so the service would carry the whole discount. Spread the discount over both.'), trap(price, 'That includes three years of service that is still to come.'), trap(v.thing - (both - price), 'You took the whole discount off this one part. Spread it over both.')] }),
        blank('service', 'For the service', now, 'usdm', { traps: [trap(rest, 'That is all three years. Only the months that have passed count.'), trap((v.service / 36) * months, 'That is at full price. The service gets its share of the discount too.'), trap(per * 12, `That is a full year. The service only started in ${MONTHS[v.at]}.`)] }),
      ],
      hints: ['The customer bought two things. Split the price between them first.', `Both carry the same ${pct(v.off)} discount. The ${item} counts when it is handed over. The service counts month by month.`],
      solution: solution(`${$(part)} for the ${item} and ${$(now)} for the service, ${$(part + now)} in all.`, [step(`Give the ${item} its share of the price. It is delivered, so all of that counts now.`, `${$(v.thing)} * ${pct(1 - v.off)} = ${$(part)}`), step('Give the service its share, and find one month.', `${$(v.service)} * ${pct(1 - v.off)} / 36 = ${$(per, 3)}`), step(`${many(months, 'month')} of service fall in this year.`, `${months} * ${$(per, 3)} = ${$(now)}`)], 'When things are sold together, split the price in line with what each sells for alone. Then count each part when it is delivered.', `There are two promises here. The ${item} is worth ${$(part)} after its share of the discount, and it counts on delivery. The service is ${$(rest)} over 36 months, and ${many(months, 'month')} of it fall in this year.`),
      seconds: 110,
    };
  }),

  drill('acct.accrual/when-revenue', 'Now, later or never?', [1, 2], (rng, level) => {
    const cards = deal(rng, level === 1 ? REVENUE.filter((_, i) => REVENUE_EASY.has(i)) : REVENUE, level === 1 ? { now: 2, later: 2, never: 2 } : { now: 3, later: 3, never: 3 });
    return {
      kind: 'sort', prompt: rng.pick(['The year ends on December 31. Is each of these revenue this year, revenue later, or never revenue?', 'You are checking a company’s revenue for the year to December 31. Where does each of these go?', 'What counts as revenue for the year to December 31?']),
      bins: [{ id: 'now', label: 'Revenue this year' }, { id: 'later', label: 'Revenue later' }, { id: 'never', label: 'Never revenue' }], cards,
      hints: ['Leave out when the cash moved. Has the company done what it was paid to do?', 'Money that has to be passed on or paid back is never revenue, and neither is money from owners.'],
      solution: solution('Work done by December 31 counts this year. Work still to come counts later. Money that is passed on, paid back or put in by owners never counts.', cardSteps(cards), 'Revenue counts when the customer gets what was promised, whatever day the cash moves.', 'I ask one thing: has the customer had what was promised? If so it is revenue now, paid or not. If the cash came first, it is deferred revenue until the work is done.'),
      seconds: level === 1 ? 45 : 75,
    };
  }),

  drill('acct.accrual/deferred-roll', 'Rolling deferred revenue', [1, 2, 3], (rng, level) => {
    const name = companyName(rng, 'software');
    if (level === 1) {
      const v = draw(rng, (r) => ({ open: r.step(20, 90, 1), billed: r.step(80, 300, 5), close: r.step(20, 110, 1) }), (x) => Math.abs(x.close - x.open) >= 5), revenue = v.open + v.billed - v.close, find = rng.pick(['revenue', 'billed', 'close'] as const), up = v.close > v.open;
      const told = { revenue: `It billed customers ${$(v.billed)} during the year, and ended with ${$(v.close)}. How much revenue did it book?`, billed: `It booked revenue of ${$(revenue)} and ended with ${$(v.close)}. How much did it bill customers?`, close: `It billed customers ${$(v.billed)} and booked revenue of ${$(revenue)}. What does it end the year with?` }[find];
      const answer = { revenue, billed: v.billed, close: v.close }[find];
      return {
        kind: 'number', prompt: `${name} bills its customers in advance. It started the year with ${$(v.open)} of deferred revenue. ${told}`,
        fields: [blank('x', { revenue: 'Revenue', billed: 'Billed to customers', close: 'Deferred revenue at year end' }[find], answer, 'usdm', { decimals: 0, traps: find === 'revenue' ? [trap(v.billed, 'That is what it billed. Some of that is for next year, and some of last year’s bills were earned this year.'), trap(v.billed + v.close - v.open, 'The change went the wrong way. When deferred revenue goes up, less was earned than billed.'), trap(v.billed - v.close, 'You left out what was there at the start. That was earned this year too.')] : find === 'billed' ? [trap(revenue, 'That is what was earned. Billing also moved deferred revenue.'), trap(revenue - v.close + v.open, 'The change went the wrong way. When deferred revenue goes up, more was billed than earned.')] : [trap(v.open + revenue - v.billed, 'Billing adds to what is owed to customers. Earning takes it away.'), trap(v.billed - revenue, 'That is the change. Add what was there at the start.')] })],
        hints: ['Bills add to deferred revenue. What takes it away?', 'What it started with, plus bills, less revenue, is what it ends with.'],
        solution: solution(`${$(answer)}.`, [step('Bills go in, and revenue comes out.', 'start + billed - revenue = end'), find === 'revenue' ? step('Solve for revenue.', `${$(v.open)} + ${$(v.billed)} - ${$(v.close)} = ${$(revenue)}`) : find === 'billed' ? step('Solve for what was billed.', `${$(revenue)} + ${$(v.close)} - ${$(v.open)} = ${$(v.billed)}`) : step('Put in the numbers.', `${$(v.open)} + ${$(v.billed)} - ${$(revenue)} = ${$(v.close)}`)], 'Start, plus what was billed, less what was earned, is the end.', `Deferred revenue went ${up ? 'up' : 'down'} by ${n(Math.abs(v.close - v.open))}, so the company billed ${n(Math.abs(v.close - v.open))} ${up ? 'more' : 'less'} than it earned. ${find === 'revenue' ? `Billing of ${n(v.billed)} means revenue of ${n(revenue)}.` : find === 'billed' ? `Revenue of ${n(revenue)} means billing of ${n(v.billed)}.` : `That takes it from ${n(v.open)} to ${n(v.close)}.`}`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const span = rng.pick([4, 4, 2]), first = rng.int(3, 12), bills = [0, 1, 2, 3].reduce<number[]>((xs, i) => [...xs, i === 0 ? first * 4 : xs[i - 1] + 4 * rng.int(-2, 7)], []).map((x) => Math.max(8, x)), revenue = bills.map((_, q) => bills.slice(Math.max(0, q - span + 1), q + 1).reduce((s, b) => s + b / span, 0)), left = bills.map((_, q) => bills.slice(0, q + 1).reduce((s, b) => s + b, 0) - revenue.slice(0, q + 1).reduce((s, b) => s + b, 0)), sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} has just started selling. Every contract runs for ${span === 4 ? 'a year' : 'six months'} and is paid in full on the first day of a quarter. Fill in revenue and deferred revenue.`,
        head: ['$ in millions', 'Q1', 'Q2', 'Q3', 'Q4'],
        rows: [
          { label: 'Billed and paid', cells: bills },
          { label: 'Revenue', cells: revenue.map((r, i) => ask(r, 'usdm', { decimals: 0, traps: [trap(bills[i], 'That is what was billed. Only the time that has passed counts.'), i > 0 && trap(bills[i] / span, `You counted this quarter’s contracts and left out the ones still running from before.`), span === 2 && i > 1 && trap(sum(bills.slice(0, i + 1)) / span, 'Contracts end after two quarters, so the oldest ones have stopped.')] })), total: true },
          { label: 'Deferred revenue, end of quarter', cells: left.map((d, i) => ask(d, 'usdm', { decimals: 0, traps: [i > 0 && trap(bills[i] - revenue[i], 'That is only the change this quarter. Add what was there before.'), i > 0 && trap(left[i - 1] + revenue[i] - bills[i], 'Bills add to it and revenue takes it away.')] })) },
        ],
        hints: [`Each quarter’s bill is earned over ${span} quarters, starting with its own.`, `The Q1 bill gives ${$(bills[0] / span)} in each of ${span === 4 ? 'the four quarters' : 'Q1 and Q2'}.`],
        solution: solution(`Revenue is ${list(revenue.map((r) => $(r)))}. Deferred revenue ends at ${$(left[3])}.`, [
          step(`A quarter’s bill is spread over ${span} quarters. In Q1:`, `${$(bills[0])} / ${span} = ${$(revenue[0])}`), step('In Q2 the first contracts are still running, and the new ones start.', `${$(bills[0] / span)} + ${$(bills[1] / span)} = ${$(revenue[1])}`), step(span === 4 ? 'Each quarter adds one more layer.' : 'From Q3 on, the oldest layer drops out.', span === 4 ? `${$(revenue[1])} + ${$(bills[2] / 4)} = ${$(revenue[2])}` : `${$(bills[1] / 2)} + ${$(bills[2] / 2)} = ${$(revenue[2])}`),
          step('Deferred revenue: what was there, plus bills, less revenue. In Q2:', `${$(left[0])} + ${$(bills[1])} - ${$(revenue[1])} = ${$(left[1])}`), step(`By the end of the year it has billed ${$(sum(bills))} and earned ${$(sum(revenue))}.`, `${$(sum(bills))} - ${$(sum(revenue))} = ${$(left[3])}`),
        ], 'Revenue is the bills spread over the life of each contract, so it follows billing with a delay.', `Each bill is earned over ${span} quarters, so by the fourth quarter revenue is made of ${span === 4 ? 'four' : 'two'} layers. The company billed ${n(sum(bills))} and earned ${n(sum(revenue))}, and the ${n(left[3])} in between is deferred revenue. So billing tells you where revenue is going before revenue does.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => { const r1 = r.step(100, 400, 10), gr = r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]), gb = r.pick([-0.1, -0.05, 0.05, 0.1, 0.2, 0.25, 0.3, 0.5]), up = r.step(5, 40, 5), d1 = r.step(50, 200, 5), b1 = r1 + up, b2 = b1 * (1 + gb), r2 = r1 * (1 + gr); return { r1, r2, gr, gb, b1, b2, d0: d1 - up, d1, d2: d1 + b2 - r2 }; }, (x) => whole(x.r2, x.b2, x.d2) && Math.abs(x.gr - x.gb) >= 0.1 - 1e-9 && x.d0 >= 0.25 * x.r1 && x.d1 <= 0.6 * x.r1 && x.d2 >= 0.15 * x.r2 && x.d2 <= 0.75 * x.r2), slower = v.gb < v.gr;
    return {
      kind: 'number', prompt: `Revenue at ${name} grew ${pct(v.gr)} this year. Customers pay in advance, so revenue follows what was sold earlier. What did it bill each year, and how fast did that grow?`,
      show: [{ type: 'table', title: name, head: ['$ in millions', 'Two years ago', 'Last year', 'This year'], rows: [['Revenue', '', v.r1, v.r2], ['Deferred revenue at year end', v.d0, v.d1, v.d2]], decimals: 0 }],
      fields: [
        blank('before', 'Billed last year', v.b1, 'usdm', { decimals: 0, traps: [trap(v.r1 - (v.d1 - v.d0), 'The change went the wrong way. When deferred revenue goes up, more was billed than earned.'), trap(v.r1 + v.d1, 'Add the change in deferred revenue. You added all of it.')] }),
        blank('now', 'Billed this year', v.b2, 'usdm', { decimals: 0, traps: [trap(v.r2 - (v.d2 - v.d1), 'The change went the wrong way. When deferred revenue goes up, more was billed than earned.'), trap(v.r2 + v.d2, 'Add the change in deferred revenue. You added all of it.')] }),
        blank('growth', 'Growth in billing', v.gb, 'pct', { traps: [trap(v.gr, 'That is the growth in revenue.'), trap(v.d2 / v.d1 - 1, 'That is the growth in deferred revenue.')] }),
      ],
      hints: ['Start, plus what was billed, less revenue, is the end. Solve that for what was billed.', `Last year deferred revenue went up by ${$(v.d1 - v.d0)}, on top of revenue of ${$(v.r1)}.`],
      solution: solution(`It billed ${$(v.b1)} and then ${$(v.b2)}, ${v.gb < 0 ? `a fall of ${pct(-v.gb)}` : `growth of ${pct(v.gb)}`}. ${slower ? 'The business is slowing down more than revenue shows.' : 'The business is growing faster than revenue shows.'}`, [
        step('What was billed is revenue plus the change in deferred revenue. Last year:', `${chain([['', v.r1], ['', v.d1], ['', -v.d0]])} = ${$(v.b1)}`), step('This year:', `${chain([['', v.r2], ['', v.d2], ['', -v.d1]])} = ${$(v.b2)}`), step('Compare the two.', `${$(v.b2)} / ${$(v.b1)} - 1 = ${pct(v.gb)}`),
      ], 'Billing is revenue plus the change in deferred revenue. It shows a slowdown before revenue does.', `Revenue grew ${pct(v.gr)}, but that mostly reflects contracts sold earlier. Billing ${v.gb < 0 ? `fell ${pct(-v.gb)}` : `grew ${pct(v.gb)}`}. ${slower ? 'So I would expect revenue growth to slow next year, and I would ask what happened to new contracts.' : 'So revenue growth should pick up next year, as those contracts are earned.'}`),
      seconds: 110,
    };
  }),

  drill('acct.accrual/prepaid', 'Paid in advance', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const [what, per] = rng.pick([['cloud computing', [1, 1.5, 2, 2.5, 3, 4]], ['insurance', [0.5, 1, 1.5, 2]], ['a stadium sponsorship', [0.5, 1, 1.5, 2]], ['the software it runs on', [0.5, 1, 1.5, 2, 2.5]]] as [string, number[]][]), each = rng.pick(per), span = rng.pick([12, 12, 18, 24]), at = rng.int(2, 11), months = 12 - at, total = each * span, cost = each * months, left = total - cost;
      return {
        kind: 'number', prompt: `On ${MONTHS[at]} 1, ${name} pays ${$(total)} for the next ${span} months of ${what}. ${year} How much of that is a cost this year, and how much is still on the balance sheet?`,
        fields: [
          blank('cost', 'Cost this year', cost, 'usdm', { traps: [trap(total, 'That is the cash. Only the months that have passed are a cost.'), trap(left, 'Those are the months still to come.'), spare(each * 12, `That is a full year. It only started in ${MONTHS[at]}.`), spare(each * (months - 1), `Count the months again. ${MONTHS[at]} counts too.`)] }),
          blank('left', 'Prepaid expense at year end', left, 'usdm', { traps: [trap(cost, 'That part has been used up. The balance sheet holds what is still to come.'), trap(total, 'Take off the months that have passed.'), trap(0, 'It has paid for months that have not happened yet. That is an asset.')] }),
        ],
        hints: ['How much is one month? How many months have passed by December 31?', `One month is ${$(each)}, and ${many(months, 'month')} have passed.`],
        solution: solution(`${$(cost)} is a cost this year, and ${$(left)} is prepaid.`, [step('Find one month.', `${$(total)} / ${span} = ${$(each)}`), step(`${many(months, 'month')} of it fall in this year.`, `${months} * ${$(each)} = ${$(cost)}`), step('The rest is an asset, because it is paid for and not used.', `${$(total)} - ${$(cost)} = ${$(left)}`)], 'A cost counts when it is used up. Until then, what you paid is an asset.', `Each month costs ${$(each)}, and ${many(months, 'month')} have passed, so ${$(cost)} is this year’s cost. The other ${$(left)} is a prepaid expense, a current asset${span - months > 12 ? ' for the part that falls in the next twelve months' : ''}.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const a = r.pick([12, 18, 24, 30, 36, 48, 60]), up = r.pick([6, 12, -6]); return { a, b: a + up, at: r.int(1, 11) }; }, (x) => x.b >= 0.75 * x.a && x.b <= 1.35 * x.a), months = 12 - v.at, old = (v.a / 12) * v.at, fresh = (v.b / 12) * months, cost = old + fresh, left = v.b - fresh;
      return {
        kind: 'number', prompt: `${name} pays for a year of insurance in advance, every ${MONTHS[v.at]} 1. Last year it paid ${$(v.a)}. This year the price went ${v.b > v.a ? 'up' : 'down'} to ${$(v.b)}. ${year} What does insurance cost this year on the income statement, and how much is prepaid at year end?`,
        fields: [
          blank('cost', 'Insurance cost this year', cost, 'usdm', { traps: [trap(v.b, 'That is the cash paid this year. The first months of the year were covered by last year’s payment.'), trap(fresh, `You left out ${v.at === 1 ? 'January' : `January to ${MONTHS[v.at - 1]}`}, which last year’s payment covered.`), trap((v.a / 12) * months + (v.b / 12) * v.at, 'The months are the wrong way round. The old price covers the start of the year.'), trap((v.a + v.b) / 2, 'That is the average of the two. Count the months at each price.')] }),
          blank('left', 'Prepaid at year end', left, 'usdm', { traps: [trap(fresh, 'Those months have passed. Prepaid is what is still to come.'), trap(v.b, 'Take off the months that have passed.')] }),
        ],
        hints: [`The year has two parts. Which payment covers ${v.at === 1 ? 'January' : `January to ${MONTHS[v.at - 1]}`}?`, `Last year’s payment covers ${many(v.at, 'month')} at ${$(v.a / 12)}. This year’s covers the other ${months} at ${$(v.b / 12)}.`],
        solution: solution(`The cost is ${$(cost)}, and ${$(left)} is prepaid.`, [step(v.at === 1 ? 'January was paid for last year.' : `January to ${MONTHS[v.at - 1]} was paid for last year.`, `${v.at} * ${$(v.a / 12)} = ${$(old)}`), step(`From ${MONTHS[v.at]} the new price applies.`, `${months} * ${$(v.b / 12)} = ${$(fresh)}`), step('Add them.', `${$(old)} + ${$(fresh)} = ${$(cost)}`), step('What this year’s payment still has to cover is prepaid.', `${$(v.b)} - ${$(fresh)} = ${$(left)}`)], 'The cost of a year is the cost of its twelve months, whoever paid for them and when.', `Last year’s payment covers ${many(v.at, 'month')} of this year, and this year’s payment covers ${months}, so the cost is ${$(cost)}. Cash paid was ${$(v.b)}. At year end ${many(v.at, 'month')} are still ahead, so ${$(left)} is prepaid.`),
        seconds: 80,
      };
    }
    if (rng.chance(0.5)) {
      const v = draw(rng, (r) => ({ per: r.pick([0.5, 1, 1.5, 2, 2.5, 3]), years: r.pick([5, 10]), free: r.pick([3, 6, 9, 10]) }), (x) => whole(((x.per * (x.years * 12 - x.free)) / x.years) * 10)), paid = v.years * 12 - v.free, total = v.per * paid, cost = total / v.years, cash = v.per * (12 - v.free);
      return {
        kind: 'number', prompt: `${name} signs a ${v.years}-year lease on its offices. The first ${v.free} months are free. After that the rent is ${$(v.per)} a month. It is an operating lease and starts on January 1. What does it pay in year 1, and what does the income statement show?`,
        fields: [
          blank('cash', 'Cash paid in year 1', cash, 'usdm', { traps: [trap(v.per * 12, `The first ${v.free} months are free.`), trap(0, `Only the first ${v.free} months are free.`)] }),
          blank('cost', 'Rent cost in year 1', cost, 'usdm', { traps: [trap(cash, 'That is the cash. The cost is spread evenly over the whole lease.'), trap(v.per * 12, 'That is a full year at the full rent. The free months lower the average.')] }),
        ],
        hints: ['Rent on an operating lease costs the same every year, whatever the payments look like.', `It pays for ${paid} months in all, so ${$(total)} over the whole lease.`],
        solution: solution(`It pays ${$(cash)}, and the cost is ${$(cost)}.`, [step(`In year 1 it pays for ${12 - v.free} months.`, `${12 - v.free} * ${$(v.per)} = ${$(cash)}`), step('Add up the rent over the whole lease.', `${paid} * ${$(v.per)} = ${$(total)}`), step('Spread it evenly.', `${$(total)} / ${v.years} = ${$(cost)}`)], 'Total rent divided by the years of the lease is the cost each year.', `The free months are really a discount on the whole lease, so they are spread over all ${v.years} years. The cost is ${$(cost)} a year, and in year 1 cash is only ${$(cash)}. In the later years it pays ${$(v.per * 12)} and still books ${$(cost)}.`),
        seconds: 80,
      };
    }
    const a = rng.step(4, 30, 1), up = rng.pick([0.5, 1, 1.5, 2]), rents = [0, 1, 2, 3, 4].map((i) => a + i * up), total = rents.reduce((s, x) => s + x, 0), cost = total / 5;
    return {
      kind: 'number', prompt: `${name} signs a five-year lease on a warehouse. The rent is ${$(a)} in year 1 and goes up by ${$(up)} every year. It is an operating lease. What does rent cost on the income statement each year? And in year 5, how much more cash goes out than the cost shows?`,
      fields: [
        blank('cost', 'Rent cost each year', cost, 'usdm', { traps: [trap(a, 'That is the cash in year 1. The cost is spread evenly over the five years.'), trap(total, 'That is all five years.')] }),
        blank('gap', 'Cash over cost in year 5', rents[4] - cost, 'usdm', { traps: [trap(rents[4], 'That is the cash in year 5. Take off the cost.'), trap(cost - rents[4], 'The size is right. In year 5 more cash goes out than the cost shows, so this is a plus.'), trap(rents[4] - a, 'That is how much the rent has gone up. Compare year 5 with the average.')] }),
      ],
      hints: ['Rent on an operating lease costs the same every year, whatever the payments look like.', `The five payments are ${list(rents.map((x) => $(x)))}.`],
      solution: solution(`${$(cost)} a year. In year 5 cash is ${$(rents[4] - cost)} more than that.`, [step('Add up the five payments.', `${rents.map((x) => $(x)).join(' + ')} = ${$(total)}`), step('Spread them evenly.', `${$(total)} / 5 = ${$(cost)}`), step('In year 5 it pays the highest rent and books the same cost.', `${$(rents[4])} - ${$(cost)} = ${$(rents[4] - cost)}`)], 'Total rent divided by the years of the lease is the cost each year.', `The cost is the average, ${$(cost)}, every year. Early on it pays less than that and later it pays more. The trick is that the average of a steady climb is the middle year, so year 3.`),
      seconds: 80,
    };
  }),

  drill('acct.accrual/owed', 'Earned and not yet paid', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      if (rng.chance(0.55)) {
        const day = rng.pick([0.4, 0.5, 0.8, 1, 1.2, 1.5, 2, 2.5, 3, 4]), since = rng.int(2, 8), owed = day * since, pay = day * 10;
        return {
          kind: 'number', prompt: `Staff at ${name} earn ${$(day)} between them each working day. They are paid every two weeks, for ten working days. On December 31, ${since} working days have gone by since the last payday. What does the company owe them, and how much of the next payday is next year’s cost?`,
          fields: [
            blank('owed', 'Owed to staff at year end', owed, 'usdm', { traps: [trap(pay, 'That is a full payday. Only the days they have worked are owed.'), trap(0, 'Payday has not come, but they have done the work. The company owes them.'), trap(pay - owed, 'Those days have not been worked yet.')] }),
            blank('next', 'Next year’s part of that payday', pay - owed, 'usdm', { traps: [trap(pay, 'Some of those days were worked this year, so they are this year’s cost.'), trap(owed, 'That is this year’s part.')] }),
          ],
          hints: ['What have they earned since the last payday?', `They have worked ${since} of the ten days.`],
          solution: solution(`It owes ${$(owed)}. The other ${$(pay - owed)} is next year’s cost.`, [step(`They have worked ${since} days that nobody has paid for.`, `${since} * ${$(day)} = ${$(owed)}`), step(`The next payday covers ten days, and ${10 - since} of them fall in next year.`, `${10 - since} * ${$(day)} = ${$(pay - owed)}`)], 'A cost counts when the work is done. Payday only moves the cash.', `They have worked ${since} days since payday, so ${$(owed)} is this year’s cost and sits in accrued expenses. When ${$(pay)} goes out in January, ${$(owed)} of it clears that, and ${$(pay - owed)} is new cost.`),
          seconds: 50,
        };
      }
      const pool = rng.step(12, 80, 4), q = rng.int(1, 3), upTo = ['March', 'June', 'September'][q - 1];
      return {
        kind: 'number', prompt: `${name} expects to pay bonuses of ${$(pool)} for this year. Staff earn them evenly through the year, and they are paid in February of next year. What is owed on the balance sheet at the end of ${upTo}? And what cost shows up in February, when they are paid as expected?`,
        fields: [
          blank('owed', `Owed at the end of ${upTo}`, (pool * q) / 4, 'usdm', { traps: [trap(0, 'Nothing has been paid, but staff have earned part of it. That part is owed.'), trap(pool, `That is the full year. By the end of ${upTo}, ${q === 1 ? 'one quarter has' : `${['', 'two', 'three'][q - 1]} quarters have`} gone by.`), trap((pool * (4 - q)) / 4, 'That is the part still to be earned.')] }),
          blank('feb', 'Cost of these bonuses in February', 0, 'usdm', { decimals: 0, traps: [trap(pool, 'The cost was booked last year, as staff earned it. Paying it moves cash and clears what is owed.'), trap(-pool, 'Paying it moves cash. The cost was booked last year.')] }),
        ],
        hints: ['Ask when staff earn it. The cost goes with that.', `By the end of ${upTo}, ${pct(q / 4)} of the year has gone by.`],
        solution: solution(`${$((pool * q) / 4)} is owed, and February has no cost.`, [step(`By the end of ${upTo}, staff have earned ${pct(q / 4)} of the year’s bonus.`, `${$(pool)} * ${pct(q / 4)} = ${$((pool * q) / 4)}`), step(`By December the full ${$(pool)} has been booked as a cost and is owed.`), step(`In February cash goes down by ${$(pool)}, and so does what is owed. The income statement does not move.`)], 'A cost counts when the work is done. Payday only moves the cash.', `The company books the bonus as staff earn it, so ${$((pool * q) / 4)} by the end of ${upTo} and all of it by December. In February it pays, and that only clears the liability.`),
        seconds: 55,
      };
    }
    if (rng.chance(0.5)) {
      const v = draw(rng, (r) => ({ open: r.int(5, 40), close: r.int(5, 40), paid: r.step(100, 400, 5) }), (x) => Math.abs(x.open - x.close) >= 3 && Math.abs(x.open - x.close) <= 14), cost = v.paid + v.close - v.open, find = rng.chance(0.6), up = v.close > v.open;
      return {
        kind: 'number', prompt: `${name} owed its staff ${$(v.open)} at the start of the year and ${$(v.close)} at the end. ${find ? `It paid them ${$(v.paid)} during the year. What did staff cost this year?` : `Staff cost ${$(cost)} this year. How much cash did it pay them?`}`,
        fields: [find ? blank('x', 'Cost of staff', cost, 'usdm', { decimals: 0, traps: [trap(v.paid, 'That is the cash. Some of it paid for last year’s work, and some of this year’s work is still unpaid.'), trap(v.paid - v.close + v.open, 'The change went the wrong way. If more is owed at the end, staff cost more than was paid.'), trap(v.paid + v.close, `Take off the ${$(v.open)} owed at the start. That was last year’s cost.`)] }) : blank('x', 'Cash paid to staff', v.paid, 'usdm', { decimals: 0, traps: [trap(cost, 'That is the cost. What is owed changed too.'), trap(cost + v.close - v.open, 'The change went the wrong way. If more is owed at the end, less was paid.')] })],
        hints: ['What is owed goes up with the cost, and down with every payday.', 'Start, plus cost, less cash paid, is the end.'],
        solution: solution(`${$(find ? cost : v.paid)}.`, [step('Costs add to what is owed, and paydays take it away.', 'start + cost - paid = end'), find ? step('Solve for the cost.', `${$(v.paid)} + ${$(v.close)} - ${$(v.open)} = ${$(cost)}`) : step('Solve for the cash.', `${$(v.open)} + ${$(cost)} - ${$(v.close)} = ${$(v.paid)}`)], 'Start, plus cost, less cash paid, is the end.', `What is owed went ${up ? 'up' : 'down'} by ${n(Math.abs(v.close - v.open))}, so staff cost ${n(Math.abs(v.close - v.open))} ${up ? 'more' : 'less'} than they were paid. That makes ${find ? `the cost ${n(cost)}` : `cash paid ${n(v.paid)}`}.`),
        seconds: 45,
      };
    }
    const v = draw(rng, (r) => ({ plan: r.step(20, 80, 4), last: r.step(12, 100, 2) }), (x) => Math.abs(x.last - x.plan) >= 4 && x.last > 0.5 * x.plan && x.last < 1.6 * x.plan && x.last !== 0.75 * x.plan), booked = v.plan * 0.75, cost = v.last - booked;
    return {
      kind: 'number', prompt: `${name} planned bonuses of ${$(v.plan)} for the year, and booked a quarter of that in each of the first three quarters. In December it turns out that the year was ${v.last > v.plan ? 'better' : 'worse'} than planned, and bonuses will be ${$(v.last)}. What cost does it book in the fourth quarter?`,
      fields: [blank('q4', 'Bonus cost in the fourth quarter', cost, 'usdm', { traps: [trap(v.last / 4, 'That is a quarter of the new number. The first three quarters were booked at the old number, so the fourth has to make up the difference.'), trap(v.plan / 4, 'That is the old plan. The year has to add up to the new number.'), trap(v.last - v.plan, `That is the change in the plan. The fourth quarter’s own share comes on top.`), trap(v.last, 'Three quarters of the old plan is booked already.')] })],
      hints: ['What does the full year have to add up to?', `It has booked ${$(booked)} so far.`],
      solution: solution(`${$(cost)}.`, [step('Add up what is booked already.', `3 * ${$(v.plan / 4)} = ${$(booked)}`), step(`The year has to add up to ${$(v.last)}.`, `${$(v.last)} - ${$(booked)} = ${$(cost)}`)], 'When an estimate changes, the full catch-up lands in the quarter you find out.', `It has booked ${$(booked)} so far, and the year has to come to ${$(v.last)}, so the fourth quarter takes ${$(cost)}. ${cost < 0 ? 'A negative cost lifts profit that quarter' : `That is ${cost > v.plan / 4 ? 'more' : 'less'} than the ${$(v.plan / 4)} of a normal quarter`}, so I would not multiply the fourth quarter by four to guess next year.`),
      seconds: 60,
    };
  }),

  drill('acct.accrual/four-boxes', 'Who owes whom?', [1, 2], (rng, level) => {
    const cards = deal(rng, BOXES, level === 1 ? { ...rng.pick([{ def: 1, rec: 2, pre: 2, acc: 1 }, { def: 2, rec: 1, pre: 1, acc: 2 }, { def: 2, rec: 1, pre: 2, acc: 1 }, { def: 1, rec: 2, pre: 1, acc: 2 }]) } : { ...rng.pick([{ def: 2, rec: 2, pre: 2, acc: 1 }, { def: 1, rec: 2, pre: 2, acc: 2 }, { def: 2, rec: 1, pre: 2, acc: 2 }, { def: 2, rec: 2, pre: 1, acc: 2 }]), none: rng.int(1, 2) });
    return {
      kind: 'sort', prompt: rng.pick(['It is December 31. What does each of these put on your balance sheet?', 'The year ends today, December 31. Where does each of these go on your balance sheet?', 'Cash and work do not always happen at the same time. Which line holds each of these on December 31?']),
      bins: [{ id: 'def', label: 'Deferred revenue' }, { id: 'rec', label: 'Accounts receivable' }, { id: 'pre', label: 'Prepaid expense' }, { id: 'acc', label: 'Accrued expense' }, ...(level === 1 ? [] : [{ id: 'none', label: 'None of these' }])], cards,
      hints: ['Two questions. Is it something you sell, or something you use? And did the cash move first, or the work?', 'Cash before work: deferred revenue if you sell it, prepaid if you use it. Work before cash: a receivable if you sell it, an accrued expense if you use it.'],
      solution: solution('Ask whether you sell it or use it, and whether cash or work came first.', cardSteps(cards), 'Cash first and work later is deferred revenue or a prepaid expense. Work first and cash later is a receivable or an accrued expense.', 'There are four cases. If I am paid first, it is deferred revenue. If I deliver first, it is a receivable. If I pay first, it is prepaid. If I use it first, it is an accrued expense.'),
      seconds: level === 1 ? 55 : 80,
    };
  }),

  drill('acct.accrual/cash-or-accrual', 'From cash books to real profit', [2, 3], (rng, level) => {
    const name = companyName(rng, 'services'), full = level === 3;
    const v = draw(rng, (r) => { const revenue = [r.step(100, 300, 5), 0], growth = r.pick([-0.1, 0, 0.1, 0.2]); revenue[1] = revenue[0] * (1 + growth); const cost = revenue.map((x) => Math.round(x * r.step(0.75, 0.92, 0.01))), roll = (share: number, base: number) => { const a = Math.round(base * share); return [a, a + r.int(-8, 14), 0].map((x, i, xs) => (i === 2 ? xs[1] + r.int(-8, 20) : x)); }; return { revenue, cost, rec: roll(0.12, revenue[0]), owed: roll(0.12, cost[0]), def: full ? roll(0.08, revenue[0]) : [0, 0, 0], pre: full ? roll(0.04, cost[0]) : [0, 0, 0] }; }, (x) => { const e = [0, 1].map((i) => x.revenue[i] - x.cost[i]), c = [0, 1].map((i) => e[i] - (x.rec[i + 1] - x.rec[i]) + (x.def[i + 1] - x.def[i]) + (x.owed[i + 1] - x.owed[i]) - (x.pre[i + 1] - x.pre[i])); return whole(...x.revenue) && [x.rec, x.owed, ...(full ? [x.def, x.pre] : [])].every((b) => b.every((y) => y >= 3)) && e.every((y) => y >= 8) && c.every((y) => y >= 3) && c.every((y, i) => Math.abs(y - e[i]) >= 4) && Math.abs(e[1] - e[0]) >= 2 && Math.abs(c[1] - c[0]) >= 2; });
    const d = (xs: number[], i: number) => xs[i + 1] - xs[i], cashIn = [0, 1].map((i) => v.revenue[i] - d(v.rec, i) + d(v.def, i)), cashOut = [0, 1].map((i) => v.cost[i] - d(v.owed, i) + d(v.pre, i)), basis = [0, 1].map((i) => cashIn[i] - cashOut[i]), real = [0, 1].map((i) => v.revenue[i] - v.cost[i]), cell = (x: number, ...traps: ReturnType<typeof trap>[]) => ask(x, 'usdm', { decimals: 0, traps });
    const upCash = basis[1] > basis[0], upReal = real[1] > real[0];
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} keeps its books by cash. It counts revenue when customers pay and costs when it pays them. A buyer asks for ${full ? 'EBITDA the proper way, on an accrual basis' : 'revenue, costs and EBITDA on an accrual basis'}. Turn the cash numbers into accrual numbers.`,
      show: [{ type: 'table', title: 'Balances', head: ['$ in millions', 'Start of last year', 'End of last year', 'End of this year'], rows: [['Owed by customers', ...v.rec], ...(full ? [['Paid ahead by customers', ...v.def]] : []), ['Owed to suppliers and staff', ...v.owed], ...(full ? [['Paid ahead to suppliers', ...v.pre]] : [])], decimals: 0 }],
      head: ['$ in millions', 'Last year', 'This year'],
      rows: [
        { label: 'Cash from customers', cells: cashIn }, { label: 'Revenue', cells: [0, 1].map((i) => cell(v.revenue[i], trap(cashIn[i], d(v.rec, i) ? 'That is the cash. What customers owe changed too.' : 'That is the cash. What customers paid ahead changed.'), trap(cashIn[i] - d(v.rec, i) + d(v.def, i), 'The changes went the wrong way. If customers owe more at the end, more was sold than was paid.'), ...(full ? [trap(cashIn[i] + d(v.rec, i) + d(v.def, i), 'Money that customers paid ahead is not earned yet, so an increase comes off.'), trap(cashIn[i] + d(v.rec, i), 'You left out what customers paid ahead.')] : []), trap(cashIn[i] + v.rec[i + 1], 'Take off what was owed at the start. That was sold the year before.'))), total: true },
        { label: 'Cash paid for costs', cells: cashOut }, { label: 'Costs', cells: [0, 1].map((i) => cell(v.cost[i], trap(cashOut[i], d(v.owed, i) ? 'That is the cash. What it owes changed too.' : 'That is the cash. What it paid ahead changed.'), trap(cashOut[i] - d(v.owed, i) + d(v.pre, i), 'The changes went the wrong way. If it owes more at the end, it used more than it paid for.'), ...(full ? [trap(cashOut[i] + d(v.owed, i), 'You left out what it paid ahead.')] : []), trap(cashOut[i] + v.owed[i + 1], 'Take off what it owed at the start. That was the year before.'))), total: true },
        { label: 'EBITDA by cash', cells: basis.map((x) => cell(x)) }, { label: 'EBITDA by accrual', cells: real.map((x, i) => cell(x, trap(basis[i], 'That is the cash version. Use revenue and costs.'))), total: true },
      ],
      hints: ['Revenue is cash from customers, plus the rise in what they owe. Costs work the same way with what the company owes.', `Last year customers owed ${$(v.rec[0])} at the start and ${$(v.rec[1])} at the end.`],
      solution: solution(`By accrual, EBITDA goes from ${$(real[0])} to ${$(real[1])}. By cash it went from ${$(basis[0])} to ${$(basis[1])}.`, [
        step(full ? 'Revenue this year: cash, plus the change in what customers owe, less the change in what they paid ahead.' : 'Revenue this year: cash, plus the change in what customers owe.', `${chain([['', cashIn[1]], ['', d(v.rec, 1)], ['', -d(v.def, 1)]])} = ${$(v.revenue[1])}`),
        step(full ? 'Costs this year: cash, plus the change in what it owes, less the change in what it paid ahead.' : 'Costs this year: cash, plus the change in what it owes.', `${chain([['', cashOut[1]], ['', d(v.owed, 1)], ['', -d(v.pre, 1)]])} = ${$(v.cost[1])}`),
        step('EBITDA by accrual this year.', `${$(v.revenue[1])} - ${$(v.cost[1])} = ${$(real[1])}`), step('Do the same for last year.', `${$(v.revenue[0])} - ${$(v.cost[0])} = ${$(real[0])}`),
      ], 'Accrual counts work when it is done. Add what others newly owe the company, and take off what it newly owes them.', upCash !== upReal ? `By cash, EBITDA went ${upCash ? 'up' : 'down'}. By accrual it went ${upReal ? 'up' : 'down'}. The difference is timing: who paid whom, and when. So I would value the company on the accrual number.` : `Both went ${upReal ? 'up' : 'down'}, from ${n(real[0])} to ${n(real[1])} by accrual and from ${n(basis[0])} to ${n(basis[1])} by cash. The difference is timing: who paid whom, and when. I would value the company on the accrual number.`),
      seconds: full ? 190 : 150,
    };
  }),
];
