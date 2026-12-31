/** Working capital: what counts, what a change does to cash, days, and why growth can eat money. */
import { list } from '~/core/fmt';
import { $, chain, drill, fact, facts, n, options, pct, solution, step, trap, type Block, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, low, maker, places, whole, type Card } from './_kit';

const m = (low_: number, high: number, by = 1) => (r: Rng): string => $(r.step(low_, high, by));
const COUNTS: Card[] = [
  [(r) => `${m(20, 90, 5)(r)} that customers owe`, 'plus', 'Accounts receivable. Cash is tied up until they pay.'],
  [(r) => `${m(20, 90, 5)(r)} of goods in the warehouse`, 'plus', 'Inventory. Money is tied up in it until it sells.'],
  [(r) => `${m(2, 12)(r)} of insurance paid in advance`, 'plus', 'A prepaid expense. The cash went out before the cost.'],
  [(r) => `${m(5, 30)(r)} of parts waiting to be built into machines`, 'plus', 'Parts and raw materials are inventory too, before anything is built from them.'],
  [(r) => `${m(15, 70, 5)(r)} owed to suppliers`, 'minus', 'Accounts payable. Suppliers are paying for part of the business.'],
  [(r) => `${m(4, 20)(r)} of wages earned and not yet paid`, 'minus', 'An accrued expense. The staff are waiting for their money.'],
  [(r) => `${m(5, 40, 5)(r)} that customers paid for work not done yet`, 'minus', 'Deferred revenue. Customers are paying for part of the business.'],
  [(r) => `${m(1, 9)(r)} set aside for repairs under warranty in the next year`, 'minus', 'An accrued cost of running the business.'],
  [(r) => `${m(10, 80, 5)(r)} of cash`, 'out', 'Cash goes into net debt. Counting it here as well would count it twice.'],
  [(r) => `${m(10, 60, 5)(r)} drawn on a bank credit line`, 'out', 'That is debt, even though it is due within a year. It goes into net debt.'],
  [(r) => `${m(5, 30, 5)(r)} of a long loan that falls due this year`, 'out', 'It is a current liability, and it is still debt.'],
  [(r) => `${m(1, 8)(r)} of interest owed to bondholders`, 'out', 'It is owed to lenders, so it goes with the debt.'],
  [(r) => `${m(5, 30, 5)(r)} of Treasury bills`, 'out', 'As good as cash, so they are treated like cash.'],
  [(r) => `${m(4, 25)(r)} of dividends declared and not yet paid`, 'out', 'It is owed to shareholders and has nothing to do with running the business.'],
  [(r) => `${m(50, 300, 10)(r)} of factories`, 'out', 'They last for years, so they are not working capital.'],
];
const COUNTS_EASY = new Set([0, 1, 4, 5, 8, 9, 14]);

/** The two dates of a working capital schedule. */
interface Wc { rec: number; inv: number; pre: number; pay: number; acc: number; def: number }
const NAMES: Record<keyof Wc, string> = { rec: 'Accounts receivable', inv: 'Inventory', pre: 'Prepaid expenses', pay: 'Accounts payable', acc: 'Accrued expenses', def: 'Deferred revenue' };
const PLUS = ['rec', 'inv', 'pre'] as const, MINUS = ['pay', 'acc', 'def'] as const;
const net = (w: Wc): number => w.rec + w.inv + w.pre - w.pay - w.acc - w.def;
const used = (w: Wc[]) => ({ plus: PLUS.filter((k) => w.some((x) => x[k])), minus: MINUS.filter((k) => w.some((x) => x[k])) });
const spelled = (w: Wc, all: Wc[] = [w]): string => { const u = used(all); return `${u.plus.map((k) => $(w[k])).join(' + ')}${u.minus.map((k) => ` - ${$(w[k])}`).join('')}`; };

/** What a kind of business ties up, as shares of sales. */
interface Kind { id: string; group: 1 | 2 | 3 | 4; name: string; rec: [number, number]; inv: [number, number]; pay: [number, number]; def: [number, number]; why: string }
const KINDS: Kind[] = [
  { id: 'grocery', group: 1, name: 'A grocery chain', rec: [1, 2], inv: [5, 7], pay: [10, 13], def: [0, 0], why: 'Shoppers pay at the till and food sells in days, so it owes suppliers more than it has on the shelves.' },
  { id: 'restaurants', group: 1, name: 'A restaurant chain', rec: [1, 2], inv: [1, 2], pay: [8, 10], def: [1, 2], why: 'Diners pay on the spot and fresh food cannot be stored, so there is almost nothing on the asset side.' },
  { id: 'software', group: 2, name: 'Software sold by the year', rec: [20, 28], inv: [0, 0], pay: [8, 11], def: [36, 48], why: 'It bills for a year up front, so deferred revenue is huge, and there is nothing to store.' },
  { id: 'airline', group: 2, name: 'An airline', rec: [3, 5], inv: [2, 3], pay: [12, 15], def: [13, 18], why: 'People buy tickets weeks before they fly, so customers pay long before the service.' },
  { id: 'whiskey', group: 3, name: 'A whiskey distiller', rec: [14, 18], inv: [55, 75], pay: [9, 13], def: [0, 0], why: 'The barrels age for years before anyone can buy them, so inventory is most of a year’s sales.' },
  { id: 'machines', group: 3, name: 'A maker of heavy machines', rec: [17, 22], inv: [22, 28], pay: [10, 13], def: [3, 5], why: 'Machines take months to build, and business customers take weeks to pay.' },
  { id: 'staffing', group: 4, name: 'A staffing agency', rec: [14, 18], inv: [0, 0], pay: [5, 7], def: [0, 0], why: 'It has nothing to store. It pays its workers every week and waits a month or more for clients to pay.' },
  { id: 'contractor', group: 4, name: 'A construction contractor', rec: [24, 30], inv: [1, 2], pay: [14, 18], def: [5, 8], why: 'It bills as work is finished and waits months to be paid, so receivables are its big number.' },
];
interface Profile { kind: Kind; rec: number; inv: number; pay: number; def: number; net: number }
const profile = (r: Rng, kind: Kind): Profile => { const at = ([a, b]: [number, number]) => r.int(a, b) / 100, rec = at(kind.rec), inv = at(kind.inv), pay = at(kind.pay), def = at(kind.def); return { kind, rec, inv, pay, def, net: rec + inv - pay - def }; };
const profileTable = (ps: Profile[], names: string[]): Block => ({ type: 'table', title: 'As a share of a year’s sales', head: ['', 'Receivables', 'Inventory', 'Payables and accrued', 'Deferred revenue'], rows: ps.map((p, i) => [names[i], p.rec, p.inv, p.pay, p.def]), unit: 'pct', decimals: 0 });

export const drills: Drill[] = [
  drill('acct.wc/in-or-out', 'Does it count?', [1, 2], (rng, level) => {
    const cards = deal(rng, level === 1 ? COUNTS.filter((_, i) => COUNTS_EASY.has(i)) : COUNTS, level === 1 ? { plus: 2, minus: 2, out: 2 } : { plus: 3, minus: 3, out: 3 });
    return {
      kind: 'sort', prompt: rng.pick(['You are working out net working capital for a company. What do you do with each of these?', 'Which of these go into net working capital, and which way?', 'A buyer wants net working capital, without cash or debt. Sort the list.']),
      bins: [{ id: 'plus', label: 'Adds to it' }, { id: 'minus', label: 'Takes from it' }, { id: 'out', label: 'Leave it out' }], cards,
      hints: ['Ask what it takes to run the business from day to day. Lenders and shareholders are not part of that.', 'If it ties up cash, it adds. If somebody else is waiting for money or goods, it takes away.'],
      solution: solution('Receivables, inventory and prepaid expenses add. Payables, accrued expenses and deferred revenue take away. Cash and debt stay out.', cardSteps(cards), 'Bankers leave cash and debt out of [[working capital]], because both are already in [[net debt]].', 'Net working capital is receivables, inventory and prepaid expenses, less payables, accrued expenses and deferred revenue. I leave out cash and anything owed to lenders, because those are in net debt.'),
      seconds: level === 1 ? 45 : 70,
    };
  }),

  drill('acct.wc/change', 'Working capital and cash', [1, 2, 3], (rng, level) => {
    const name = maker(rng), make = (r: Rng): Wc => ({ rec: r.step(30, 120, 1), inv: r.step(30, 120, 1), pre: level > 1 ? r.step(3, 15, 1) : 0, pay: r.step(20, 80, 1), acc: r.step(6, 30, 1), def: level > 1 ? r.step(5, 30, 1) : 0 });
    if (level === 1) {
      const w = draw(rng, make, (x) => net(x) >= 20), cash = rng.step(10, 80, 1), debt = rng.step(10, 60, 5), v = net(w), rows: [string, number][] = [['Cash', cash], ...PLUS.filter((k) => w[k]).map((k): [string, number] => [NAMES[k], w[k]]), ...MINUS.filter((k) => w[k]).map((k): [string, number] => [NAMES[k], w[k]]), ['Loan due within a year', debt]];
      return {
        kind: 'number', prompt: rng.pick([`What is the net working capital of ${name}, leaving out cash and debt?`, `Here are the current lines from the balance sheet of ${name}. How much cash does running the business tie up?`, `Give the net working capital of ${name}, the way a banker counts it.`]),
        show: [{ type: 'table', title: name, head: ['$ in millions', 'Today'], rows, decimals: 0 }],
        fields: [blank('nwc', 'Net working capital', v, 'usdm', { decimals: 0, traps: [trap(v + cash, 'You counted the cash. Bankers leave it out, because it goes into net debt.'), trap(v + cash - debt, 'That is current assets less current liabilities, the textbook version. Bankers leave out cash and debt.'), trap(v - debt, 'You took off the loan. That is debt, so it stays out.'), trap(w.rec + w.inv, 'You left out what the company owes its suppliers and staff.'), trap(v + w.acc, 'You left out accrued expenses. Staff are waiting for that money.')] })],
        hints: ['Leave out cash and the loan. What is left on each side?', 'Add receivables and inventory. Take off payables and accrued expenses.'],
        solution: solution(`Net working capital is ${$(v)}.`, [step(`Leave out the ${$(cash)} of cash and the ${$(debt)} loan. Both belong in net debt.`), step('Add what ties up cash and take off what others are waiting for.', `${spelled(w)} = ${$(v)}`)], '[[Net working capital]] is the money it takes to run the business from day to day, without cash or debt.', `Receivables of ${n(w.rec)} and inventory of ${n(w.inv)}, less payables of ${n(w.pay)} and accrued expenses of ${n(w.acc)}, is ${n(v)}. I leave out cash and the loan because they are in net debt.`),
        seconds: 45,
      };
    }
    const move = (r: Rng, x: number) => Math.max(1, x + r.int(-Math.ceil(x * 0.2), Math.ceil(x * 0.35)));
    if (level === 2) {
      const [a, b] = draw(rng, (r) => { const x = make(r); return [x, { rec: move(r, x.rec), inv: move(r, x.inv), pre: move(r, x.pre), pay: move(r, x.pay), acc: move(r, x.acc), def: move(r, x.def) }] as const; }, ([x, y]) => net(x) >= 20 && net(y) >= 20 && Math.abs(net(y) - net(x)) >= 4 && Math.abs(net(y) - net(x)) <= 40), d = net(b) - net(a), keys = [...PLUS, ...MINUS];
      const wrongWay = keys.map((k) => ({ k, v: -(d - 2 * (b[k] - a[k]) * ((PLUS as readonly string[]).includes(k) ? 1 : -1)) })).filter(({ k }) => b[k] !== a[k]).slice(0, 4);
      return {
        kind: 'number', prompt: rng.pick([`What did net working capital at ${name} do to cash this year? Use a minus if it used cash.`, `Work out net working capital for ${name} at both dates, and what the change did to cash. Use a minus if it used cash.`]),
        show: [{ type: 'table', title: name, head: ['$ in millions', 'Last year', 'This year'], rows: keys.map((k) => [NAMES[k], a[k], b[k]]), decimals: 0 }],
        fields: [
          blank('now', 'Net working capital this year', net(b), 'usdm', { decimals: 0, traps: [trap(net(a), 'That is last year.'), trap(net(b) + 2 * b.def, 'You added deferred revenue. Customers paid it in advance, so it takes away.'), trap(b.rec + b.inv + b.pre, 'You left out what the company owes.')] }),
          blank('cash', 'What the change did to cash', -d, 'usdm', { decimals: 0, traps: [trap(d, `The size is right. Net working capital went ${d > 0 ? 'up, so more cash is tied up' : 'down, so cash was set free'}.`), trap(-net(b), 'That is the whole of net working capital. Only the change moves cash this year.'), ...wrongWay.map(({ k, v }) => trap(v, `Check ${low(NAMES[k])}. That line went the wrong way.`))] }),
        ],
        hints: ['Work out net working capital at each date. Then take the difference.', `Last year it was ${$(net(a))}.`],
        solution: solution(`Net working capital went from ${$(net(a))} to ${$(net(b))}, which ${d > 0 ? `used ${$(d)} of cash` : `set free ${$(-d)} of cash`}.`, [step('Last year.', `${spelled(a, [a, b])} = ${$(net(a))}`), step('This year.', `${spelled(b, [a, b])} = ${$(net(b))}`), step(d > 0 ? 'It went up, so more cash is tied up in the business.' : 'It went down, so cash came out of the business.', `${$(net(a))} - ${$(net(b))} = ${$(-d)}`)], 'When net working capital goes up, cash goes down by the same amount.', `Net working capital went from ${n(net(a))} to ${n(net(b))}. ${d > 0 ? `That ties up ${n(d)} more cash, so it comes off the cash flow` : `That is ${n(-d)} less tied up, so it adds to cash flow`}.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const sales = r.step(200, 1000, 50), share = r.pick([0.08, 0.1, 0.12, 0.15, 0.2, 0.25]), growth = r.pick([0.1, 0.2, 0.3, 0.4, -0.1, -0.2]), cut = r.pick([0, 0, 0.02]); return { sales, share, growth, cut, now: sales * share, next: sales * (1 + growth), later: sales * (1 + growth) * (share - cut) }; }, (v) => whole(v.now, v.next, v.later) && Math.abs(v.later - v.now) >= 2 && v.share - v.cut >= 0.06), d = v.later - v.now;
    return {
      kind: 'number', prompt: `Sales at ${name} are ${$(v.sales)}, and net working capital is ${$(v.now)}. Next year sales ${v.growth > 0 ? 'grow' : 'fall'} by ${pct(Math.abs(v.growth))}.${v.cut ? ` It also plans to run tighter, and get net working capital down by ${n(v.cut * 100)} points of sales.` : ' Net working capital stays the same share of sales.'} What does that do to cash next year? Use a minus if it uses cash.`,
      fields: [
        blank('later', 'Net working capital next year', v.later, 'usdm', { decimals: 0, traps: [trap(v.now, 'That is today. It moves with sales.'), v.cut > 0 && trap(v.next * v.share, `You left out the plan to run tighter. It would be ${pct(v.share - v.cut)} of sales.`), v.cut > 0 && trap(v.now * (1 + v.growth) - v.now * v.cut, 'The points come off the share of sales, so work out the new share first.')].filter((t) => !!t) }),
        blank('cash', 'What that does to cash', -d, 'usdm', { decimals: 0, traps: [trap(d, `The size is right. Working capital goes ${d > 0 ? 'up, so cash goes in' : 'down, so cash comes out of it'}.`), trap(-v.later, 'That is all of it. Most of that money is in the business already. Only the change moves cash.')] }),
      ],
      hints: [`What share of sales is net working capital today?`, `It is ${pct(v.share)} of sales. Next year’s sales are ${$(v.next)}.`],
      solution: solution(`Net working capital goes to ${$(v.later)}, which ${d > 0 ? `uses ${$(d)} of cash` : `sets free ${$(-d)} of cash`}.`, [step('Find its share of sales today.', `${$(v.now)} / ${$(v.sales)} = ${pct(v.share)}`), step('Work out next year’s sales.', `${$(v.sales)} * ${n(1 + v.growth)} = ${$(v.next)}`), step(v.cut ? `The share comes down to ${pct(v.share - v.cut)}.` : 'Use the same share.', `${$(v.next)} * ${pct(v.share - v.cut)} = ${$(v.later)}`), step('Only the change moves cash.', `${$(v.now)} - ${$(v.later)} = ${$(-d)}`)], 'When working capital is a steady share of sales, growth uses cash and shrinking sets it free.', `It ties up ${pct(v.share)} of sales. ${v.growth > 0 ? 'More' : 'Fewer'} sales take that from ${n(v.now)} to ${n(v.later)}${v.cut ? `, even at ${pct(v.share - v.cut)}` : ''}, so ${d > 0 ? `${n(d)} of cash goes in` : `${n(-d)} of cash comes out`}.${v.growth < 0 ? ' That is why cash flow often holds up in the first year of a downturn.' : ''}`),
      seconds: 80,
    };
  }),

  drill('acct.wc/days', 'Days and the cash cycle', [1, 2, 3], (rng, level) => {
    const name = maker(rng), a = rng.int(2, 6), b = rng.int(Math.ceil(a / 2), a - 1) + (a > 2 && rng.chance(0.4) ? 0.5 : 0), sales = 365 * a, cogs = 365 * b;
    if (level === 1) {
      const which = rng.pick(['rec', 'inv', 'pay'] as const), base = which === 'rec' ? sales : cogs, days = which === 'rec' ? rng.step(20, 90, 2) : which === 'inv' ? rng.step(24, 120, 4) : rng.step(20, 80, 2), balance = (base / 365) * days;
      const says = { rec: ['How long do customers take to pay', 'Days to collect', 'Receivables', 'sales'], inv: ['How long do goods sit in the warehouse', 'Days of inventory', 'Inventory', 'cost of goods sold'], pay: ['How long does it take to pay suppliers', 'Days to pay', 'Payables', 'cost of goods sold'] }[which], other = which === 'rec' ? cogs : sales;
      return {
        kind: 'number', prompt: `${says[0]} at ${name}? Use a 365-day year and the balance at year end.`,
        show: [facts([fact('Sales', sales, 'usdm', 0), fact('Cost of goods sold', cogs, 'usdm', places(cogs)), fact(says[2], balance, 'usdm', 0)])],
        fields: [blank('days', says[1], days, 'days', { decimals: 0, traps: [trap((balance / other) * 365, `You divided by ${which === 'rec' ? 'the cost of goods. Customers owe the price they were charged, so use sales' : `sales. ${says[2]} ${which === 'inv' ? 'is' : 'are'} carried at cost, so use cost of goods sold`}.`), trap(base / balance, `That is how many times a year ${which === 'rec' ? 'it collects' : which === 'inv' ? 'the warehouse turns over' : 'it pays its suppliers'}. Divide 365 by it to get days.`), trap((balance / base) * 100, 'That is a percentage of the year. Multiply by 365 to get days.')] })],
        hints: [`Work out one day of ${says[3]}. Then see how many of those days the balance covers.`, `One day of ${says[3]} is ${$(base / 365)}.`],
        solution: solution(`${days} days.`, [step(`One day of ${says[3]}.`, `${$(base)} / 365 = ${$(base / 365)}`), step(`The balance covers this many days.`, `${$(balance)} / ${$(base / 365)} = ${days}`)], which === 'rec' ? 'Receivables go with sales. Inventory and payables go with cost of goods sold.' : `${says[2]} ${which === 'inv' ? 'is' : 'are'} carried at cost, so compare with cost of goods sold.`, `It ${which === 'rec' ? 'sells' : 'goes through'} ${$(base / 365)} ${which === 'rec' ? 'a day' : 'of goods a day at cost'}, and the balance is ${$(balance)}, so that is ${days} days.`),
        seconds: 50,
      };
    }
    const dso = rng.step(30, 80, 2), dio = rng.step(30, 110, 2), dpo = rng.step(24, 70, 2), rec = a * dso, inv = b * dio, pay = b * dpo, cycle = dso + dio - dpo;
    if (level === 2) return {
      kind: 'number', prompt: rng.pick([`How many days of its own cash does ${name} have tied up? Work out the three measures and put them together. Use a 365-day year and the balances at year end.`, `Work out the cash conversion cycle of ${name}. Use a 365-day year and the balances at year end.`]),
      show: [facts([fact('Sales', sales, 'usdm', 0), fact('Cost of goods sold', cogs, 'usdm', places(cogs)), fact('Receivables', rec, 'usdm', 0), fact('Inventory', inv, 'usdm', 0), fact('Payables', pay, 'usdm', 0)])],
      fields: [
        blank('dso', 'Days to collect from customers', dso, 'days', { decimals: 0, traps: [trap((rec / cogs) * 365, 'You used cost of goods sold. Customers owe the price, so use sales.')] }), blank('dio', 'Days goods sit in inventory', dio, 'days', { decimals: 0, traps: [trap((inv / sales) * 365, 'You used sales. Inventory is carried at cost, so use cost of goods sold.')] }),
        blank('dpo', 'Days before it pays suppliers', dpo, 'days', { decimals: 0, traps: [trap((pay / sales) * 365, 'You used sales. Payables are for goods at cost, so use cost of goods sold.')] }), blank('cycle', 'Cash conversion cycle', cycle, 'days', { decimals: 0, traps: [trap(dso + dio + dpo, 'You added the days it takes to pay. Suppliers cover those days, so they come off.'), trap(dso - dio + dpo, 'Inventory went the wrong way. Goods in the warehouse tie up cash.'), trap(dio - dpo, 'You left out the days customers take.')] }),
      ],
      hints: [`One day of sales is ${$(a)}, and one day of cost of goods is ${$(b)}.`, 'Cash is tied up while goods sit and while customers take their time. Suppliers cover some of those days.'],
      solution: solution(`${dso} days to collect, ${dio} in inventory, ${dpo} to pay: a cycle of ${cycle} days.`, [step(`One day of sales is ${$(a)}.`, `${$(rec)} / ${$(a)} = ${dso}`), step(`One day of cost of goods is ${$(b)}.`, `${$(inv)} / ${$(b)} = ${dio}`), step('Payables also go with cost of goods.', `${$(pay)} / ${$(b)} = ${dpo}`), step('Add the days cash is tied up, and take off the days suppliers cover.', `${dio} + ${dso} - ${dpo} = ${cycle}`)], 'Days in inventory, plus days to collect, less days to pay.', `Goods sit for ${dio} days and customers take ${dso} more, and suppliers wait ${dpo}. So the company’s own cash is out for ${cycle} days.`),
      seconds: 110,
    };
    const lever = rng.pick(['rec', 'inv', 'pay'] as const), second = rng.pick((['rec', 'inv', 'pay'] as const).filter((k) => k !== lever)), days = { rec: dso, inv: dio, pay: dpo }, shift = { rec: -rng.int(2, 12), inv: -rng.int(3, 15), pay: rng.int(3, 15) }, per = { rec: a, inv: b, pay: b }, picked = [lever, second], frees = picked.map((k) => Math.abs(shift[k]) * per[k]), all = frees[0] + frees[1];
    const tell = { rec: `customers pay in ${dso + shift.rec} days, down from ${dso}`, inv: `goods sit for ${dio + shift.inv} days, down from ${dio}`, pay: `suppliers wait ${dpo + shift.pay} days, up from ${dpo}` }, why = { rec: `Collecting ${Math.abs(shift.rec)} days sooner frees that many days of sales.`, inv: `Holding ${Math.abs(shift.inv)} days less inventory frees that many days of cost.`, pay: `Paying ${shift.pay} days later keeps that many days of cost.` };
    return {
      kind: 'number', prompt: `${name} has a new finance chief, who promises two things: ${tell[lever]}, and ${tell[second]}. How much cash would that set free? Use a 365-day year.`,
      show: [facts([fact('Sales', sales, 'usdm', 0), fact('Cost of goods sold', cogs, 'usdm', places(cogs))])],
      fields: [blank('cash', 'Cash set free', all, 'usdm', { traps: [trap((Math.abs(shift[lever]) + Math.abs(shift[second])) * a, 'You used sales for both. Inventory and payables go with cost of goods sold.'), trap(Math.abs(frees[0] - frees[1]), 'You took one off the other. Both of these set cash free.'), trap(frees[0], `That is the first one alone. Add the second.`), trap(frees[1], 'That is the second one alone. Add the first.'), trap(picked.reduce((s, k) => s + (days[k] + shift[k]) * per[k], 0), 'Those are the new balances. The cash comes from the change in days.')] })],
      hints: [`One day of sales is ${$(a)}. One day of cost of goods is ${$(b)}.`, 'For each one, multiply the change in days by the right amount for one day.'],
      solution: solution(`${$(all)}.`, [step('One day of sales.', `${$(sales)} / 365 = ${$(a)}`), step('One day of cost of goods.', `${$(cogs)} / 365 = ${$(b)}`), ...picked.map((k, i) => step(why[k], `${Math.abs(shift[k])} * ${$(per[k])} = ${$(frees[i])}`)), step('Add them.', `${$(frees[0])} + ${$(frees[1])} = ${$(all)}`)], 'A change in days times one day of sales, or of cost, is the cash it moves. It happens once.', `One day of sales is ${n(a)} and one day of cost is ${n(b)}. The two promises are worth ${n(frees[0])} and ${n(frees[1])}, so ${n(all)} in all. That comes in once and does not repeat, so I would not put a multiple on it.`),
      seconds: 90,
    };
  }),

  drill('acct.wc/timeline', 'From buying to being paid', [1, 2], (rng, level) => {
    const sameDay = rng.chance(0.25), [who, goods] = rng.pick(sameDay ? [['A chain of shoe shops', 'shoes'], ['A furniture chain', 'sofas'], ['A chain of bike shops', 'bikes'], ['A chain of book shops', 'books']] : [['A shoe wholesaler', 'shoes'], ['A wine importer', 'wine'], ['A parts dealer', 'pumps'], ['A toy importer', 'toys'], ['A paper wholesaler', 'paper']]);
    const { dio, dso, dpo } = draw(rng, (r) => ({ dio: r.step(20, 90, 5), dso: sameDay ? 0 : r.step(10, 60, 5), dpo: r.step(10, 100, 5) }), (v) => level === 1 || v.dio + v.dso !== v.dpo), gap = dio + dso - dpo;
    const story = `${who} takes in ${goods} on day 0. It sells ${['wine', 'paper'].includes(goods) ? 'it' : 'them'} on day ${dio}, and the buyer pays ${sameDay ? 'on the spot' : `on day ${dio + dso}`}. It pays its own supplier on day ${dpo}.`;
    const traps = [trap(dio + dso, 'You started the clock on day 0. Its own cash only goes out when it pays the supplier.'), trap(-gap, `The size is right. ${gap > 0 ? 'It pays before it is paid, so this is a plus' : 'It is paid before it has to pay, so this is a minus'}.`), trap(dio - dpo, 'You stopped at the sale. The cash comes when the buyer pays.'), trap(dio + dso + dpo, 'You added the days the supplier waits. The supplier covers those, so they come off.')];
    const steps = [step(`Cash comes in on day ${dio + dso}${sameDay ? ', the day of the sale' : ''}, and goes out on day ${dpo}.`, `${dio + dso} - ${dpo} = ${gap}`)], rule = 'Days in inventory, plus days to collect, less days to pay.';
    if (level === 1) return {
      kind: 'number', prompt: `${story} For how many days is its own cash tied up? Use a minus if it is paid before it has to pay.`,
      fields: [blank('gap', 'Days its cash is tied up', gap, 'days', { decimals: 0, traps })],
      hints: ['When does its own cash go out? When does cash come in?', `Cash comes in on day ${dio + dso}.`],
      solution: solution(`${gap} days.`, [...steps, step(`The same sum the usual way: ${dio} days in inventory, plus ${dso} to collect, less ${dpo} to pay.`, `${dio} + ${dso} - ${dpo} = ${gap}`)], rule, gap > 0 ? `It pays on day ${dpo} and is paid on day ${dio + dso}, so its own money is out for ${gap} days. That is the cash conversion cycle.` : gap === 0 ? 'It is paid on the very day it has to pay, so none of its own money is tied up.' : `It is paid on day ${dio + dso} and does not pay the supplier until day ${dpo}. So it holds the supplier’s money for ${-gap} days, and the more it sells, the more cash it has.`),
      seconds: 40,
    };
    const daily = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8]), tied = daily * gap, more = rng.pick([2, 3]);
    return {
      kind: 'number', prompt: `${story} It does this every day, with ${goods} that cost it ${$(daily)}. How much of its own cash is tied up at any time? And how much more would it need to be ${more === 2 ? 'twice' : 'three times'} the size? Count at cost, and use a minus if it holds other people’s cash.`,
      fields: [blank('tied', 'Cash tied up', tied, 'usdm', { traps: [trap(daily * (dio + dso), 'You started the clock on day 0. Its own cash only goes out when it pays the supplier.'), trap(-tied, `The size is right. ${gap > 0 ? 'It pays before it is paid, so this is a plus' : 'It is paid first, so this is a minus'}.`), trap(daily * (dio - dpo), 'You stopped at the sale. The cash comes when the buyer pays.')] }), blank('more', 'Extra it would need', tied * (more - 1), 'usdm', { traps: [trap(tied * more, 'That is the total at the new size. Take off what is tied up already.')] })],
      hints: [`How many days is each day’s purchase waiting to turn back into cash?`, `The gap is ${gap} days, and each day adds ${$(daily)}.`],
      solution: solution(gap > 0 ? `${$(tied)} is tied up, and growing takes ${$(tied * (more - 1))} more.` : `It holds ${$(-tied)} of other people’s money, and growing brings in ${$(-tied * (more - 1))} more.`, [...steps, step(`On any day, ${Math.abs(gap)} days of purchases are ${gap < 0 ? 'paid for by customers and still owed to suppliers' : 'paid for and not yet collected'}.`, `${gap} * ${$(daily)} = ${$(tied)}`), step(`At ${more === 2 ? 'twice' : 'three times'} the size it is ${more} times that.`, `${$(tied)} * ${more} = ${$(tied * more)}`), step('The extra is the difference.', `${chain([['', tied * more], ['', -tied]])} = ${$(tied * (more - 1))}`)], 'Cash tied up is one day of cost times the days in the cycle. It grows as fast as the business does.', gap > 0 ? `Its cash is out for ${gap} days, at ${$(daily)} a day, so ${$(tied)} is tied up. Growing to ${more === 2 ? 'twice' : 'three times'} the size takes another ${$(tied * (more - 1))} before it has earned anything from it.` : `It is paid ${-gap} days before it pays, so it is holding ${$(-tied)} of its suppliers’ money. Growing brings in more cash. The risk is the other direction: if sales shrink, that money has to go back.`),
      seconds: 80,
    };
  }),

  drill('acct.wc/growth-plan', 'What growth costs in cash', [2, 3], (rng, level) => {
    const name = maker(rng), cell = (x: number, ...traps: (ReturnType<typeof trap> | false)[]) => ask(x, 'usdm', { decimals: 0, traps });
    if (level === 2) {
      const v = draw(rng, (r) => { const start = r.step(100, 500, 20), growth = r.pick([0.2, 0.25, 0.5]), share = r.pick([0.1, 0.15, 0.2, 0.25, 0.3]), margin = r.pick([0.04, 0.05, 0.08, 0.1]), sales = [0, 1, 2, 3].map((i) => start * (1 + growth) ** i); return { growth, share, margin, sales, nwc: sales.map((s) => s * share), profit: sales.map((s) => s * margin) }; }, (v) => whole(...v.sales, ...v.nwc, ...v.profit.slice(1)) && v.sales[3] <= 1700), rise = [1, 2, 3].map((i) => v.nwc[i] - v.nwc[i - 1]), left = rise.map((r, i) => v.profit[i + 1] - r), short = left.every((x) => x < 0);
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} plans to grow sales ${pct(v.growth)} a year. Net working capital stays at ${pct(v.share)} of sales, and net income at ${pct(v.margin)}. How much cash does the growth take, and does profit cover it? Capital spending and depreciation are equal, so leave them out.`,
        head: ['$ in millions', 'Today', 'Year 1', 'Year 2', 'Year 3'],
        rows: [
          { label: 'Sales', cells: v.sales }, { label: 'Net working capital', cells: v.nwc.map((w, i) => (i === 0 ? w : cell(w, trap(v.nwc[i - 1], 'That is the year before.')))) },
          { label: 'Cash that goes into it', cells: ['', ...rise.map((r, i) => cell(r, trap(v.nwc[i + 1], 'That is all of it. Only the increase takes new cash.'), trap(-r, 'Put it as a plus here. The next line takes it off.')))] }, { label: 'Net income', cells: ['', ...v.profit.slice(1)] },
          { label: 'Cash left', cells: ['', ...left.map((l, i) => cell(l, trap(v.profit[i + 1] + rise[i], 'You added the cash that goes into working capital. It comes off.'), trap(v.profit[i + 1] - v.nwc[i + 1], 'You took off all of net working capital. Only the increase takes new cash.')))], total: true },
        ],
        hints: [`Net working capital is ${pct(v.share)} of each year’s sales.`, `In year 1 sales go up by ${$(v.sales[1] - v.sales[0])}, and ${pct(v.share)} of that is tied up.`],
        solution: solution(`The growth takes ${list(rise.map((r) => $(r)))}. ${short ? 'Profit does not cover it, so the company needs outside money every year.' : left.every((l) => l >= 0) ? 'Profit covers it.' : 'Profit covers it in some years only.'}`, [
          step(`Take ${pct(v.share)} of sales each year. In year 1:`, `${$(v.sales[1])} * ${pct(v.share)} = ${$(v.nwc[1])}`), step('Only the increase takes new cash.', `${$(v.nwc[1])} - ${$(v.nwc[0])} = ${$(rise[0])}`), step('Take it off net income.', `${$(v.profit[1])} - ${$(rise[0])} = ${$(left[0])}`), step(`Do the same for years 2 and 3: ${$(left[1])} and ${$(left[2])}.`),
        ], 'Every new dollar of sales ties up working capital’s share of it. If that is more than profit brings in, a profitable company runs out of cash.', `Each extra dollar of sales ties up ${n(v.share * 100)} cents, and the company only earns ${n(v.margin * 100)} cents on a dollar. At ${pct(v.growth)} growth it ${short ? 'needs outside cash every year, even though it is profitable' : left.every((l) => l >= 0) ? 'still pays for its own growth' : 'is close to the edge'}.`),
        seconds: 130,
      };
    }
    const v = draw(rng, (r) => { const sales = [1, 0, 0, 0], ratio = r.pick([0.5, 0.6, 0.75, 0.8]); sales[0] = r.pick([0.5, 1, 1.5, 2]); for (let i = 1; i < 4; i++) sales[i] = sales[i - 1] + r.pick([0.5, 1]); const dso = r.step(20, 60, 10), dio = r.step(20, 100, 10), dpo = r.step(20, 60, 10); return { sales, ratio, dso, dio, dpo }; }, (v) => whole(...v.sales.flatMap((s) => [s * v.dso, s * v.ratio * v.dio, s * v.ratio * v.dpo])) && v.dio * v.ratio + v.dso - v.dpo * v.ratio > 10), cost = v.sales.map((s) => s * v.ratio), rec = v.sales.map((s) => s * v.dso), inv = cost.map((c) => c * v.dio), pay = cost.map((c) => c * v.dpo), nwc = rec.map((_, i) => rec[i] + inv[i] - pay[i]), rise = [1, 2, 3].map((i) => nwc[i] - nwc[i - 1]);
    const per = (x: number) => n(x, 2);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `How much cash does the growth plan of ${name} need for working capital? Customers pay after ${v.dso} days. Goods sit for ${v.dio} days. Suppliers are paid after ${v.dpo} days. Goods cost ${pct(v.ratio)} of the price.`,
      show: [{ type: 'table', head: ['$ in millions a day', 'Today', 'Year 1', 'Year 2', 'Year 3'], rows: [['Sales', ...v.sales], ['Cost of goods', ...cost]], decimals: 2 }], head: ['$ in millions, at year end', 'Today', 'Year 1', 'Year 2', 'Year 3'],
      rows: [
        { label: 'Receivables', cells: rec.map((x, i) => (i === 0 ? x : cell(x, trap(cost[i] * v.dso, 'You used cost. Customers owe the price, so use sales.')))) }, { label: 'Inventory', cells: inv.map((x, i) => (i === 0 ? x : cell(x, trap(v.sales[i] * v.dio, 'You used sales. Goods are carried at cost.')))) }, { label: 'Payables', cells: pay.map((x, i) => (i === 0 ? x : cell(x, trap(v.sales[i] * v.dpo, 'You used sales. Suppliers are owed the cost.')))) },
        { label: 'Net working capital', cells: nwc.map((x, i) => (i === 0 ? x : cell(x, trap(rec[i] + inv[i] + pay[i], 'You added payables. Suppliers are covering that part, so it comes off.')))), total: true }, { label: 'Cash that goes into it', cells: ['', ...rise.map((x, i) => cell(x, trap(nwc[i + 1], 'That is all of it. Only the increase takes new cash.')))] },
      ],
      hints: ['Each balance is a number of days times one day of sales or of cost.', `In year 1, receivables are ${v.dso} days of ${$(v.sales[1])}.`],
      solution: solution(`It needs ${list(rise.map((r) => $(r)))}, or ${$(nwc[3] - nwc[0])} over the three years.`, [
        step('Receivables in year 1: days times sales a day.', `${v.dso} * $${per(v.sales[1])}m = ${$(rec[1])}`), step('Inventory goes with cost.', `${v.dio} * $${per(cost[1])}m = ${$(inv[1])}`), step('So do payables.', `${v.dpo} * $${per(cost[1])}m = ${$(pay[1])}`), step('Put them together.', `${$(rec[1])} + ${$(inv[1])} - ${$(pay[1])} = ${$(nwc[1])}`), step('Only the increase takes new cash.', `${$(nwc[1])} - ${$(nwc[0])} = ${$(rise[0])}`),
      ], 'Turn days into balances, and balances into cash. The increase is what the plan has to pay for.', `At ${v.dso} days to collect, ${v.dio} of inventory and ${v.dpo} to pay, net working capital goes from ${n(nwc[0])} to ${n(nwc[3])}. So the plan needs ${n(nwc[3] - nwc[0])} of cash for that alone, before any equipment.`),
      seconds: 170,
    };
  }),

  drill('acct.wc/who-funds', 'Whose money is it?', [2, 3], (rng, level) => {
    const groups = [1, 2, 3, 4] as const, ps = draw(rng, (r) => groups.map((g) => profile(r, r.pick(KINDS.filter((k) => k.group === g)))), (xs) => xs.every((a, i) => xs.every((b, j) => i === j || Math.abs(a.net - b.net) >= 0.03))), row = (p: Profile) => `${pct(p.rec, 0)} + ${pct(p.inv, 0)} - ${pct(p.pay, 0)} - ${pct(p.def, 0)} = ${pct(p.net, 0)}`;
    if (level === 3) {
      const mixed = rng.shuffle(ps), names = ['Company A', 'Company B', 'Company C', 'Company D'];
      return {
        kind: 'match', prompt: rng.pick(['Four companies, and the names have fallen off. Which business is each one?', 'You only have their working capital. Which company does what?', '“Tell me what this company does from its balance sheet.” Match each one.']), show: [profileTable(mixed, names)],
        pairs: mixed.map((p, i) => ({ left: names[i], right: p.kind.name })),
        hints: ['Look for the number that stands out in each row. What kind of business would have that?', 'Lots of deferred revenue means customers pay first. No inventory means it sells a service.'],
        solution: solution(mixed.map((p, i) => `${names[i]}: ${low(p.kind.name)}`).join('. ') + '.', mixed.map((p, i) => step(`**${names[i]} is ${low(p.kind.name)}.** ${p.kind.why}`)), 'Working capital shows how a business runs: who pays first, and what has to be stored.', 'I look for the number that stands out. Big inventory means something takes a long time to make or sell. Big deferred revenue means customers pay first. Receivables with no inventory means a service billed to other companies.'),
        seconds: 80,
      };
    }
    const least = [...ps].sort((a, b) => a.net - b.net)[0], most = [...ps].sort((a, b) => b.net - a.net)[0], grow = rng.chance(0.5), extra = rng.pick([50, 100, 200]), right = grow ? least : most, mixed = rng.shuffle(ps);
    return {
      kind: 'choice', prompt: grow ? `Each of these companies adds ${$(extra)} of sales, and its working capital stays the same share of sales. Which one gets the most cash from growing?` : `Each of these companies wants to add ${$(extra)} of sales, and its working capital stays the same share of sales. Which one has to find the most cash?`,
      show: [profileTable(mixed, mixed.map((p) => p.kind.name))],
      options: options(right.kind.name, `Its net working capital is ${pct(right.net, 0)} of sales, so ${$(extra)} more sales ${right.net < 0 ? `bring in ${$(-right.net * extra)}` : `take ${$(right.net * extra)}`}. ${right.kind.why}`, mixed.filter((p) => p !== right).map((p) => [p.kind.name, `Its net working capital is ${pct(p.net, 0)} of sales, so ${$(extra)} more sales ${p.net < 0 ? `bring in ${$(-p.net * extra)}` : `take ${$(p.net * extra)}`}.`])),
      hints: ['Work out net working capital as a share of sales for each one.', 'If the share is below zero, customers and suppliers are paying for the growth.'],
      solution: solution(`${right.kind.name}. Net working capital is ${pct(right.net, 0)} of sales.`, [...mixed.map((p) => step(`${p.kind.name}.`, row(p))), step(`On ${$(extra)} of new sales, that is ${right.net < 0 ? `${$(-right.net * extra)} of cash coming in` : `${$(right.net * extra)} of cash going in`}. ${right.kind.why}`)], 'Net working capital as a share of sales says what each new dollar of sales costs in cash. Below zero, growth pays for itself.', `${right.kind.name} has net working capital of ${pct(right.net, 0)} of sales. ${right.kind.why} So growing ${right.net < 0 ? 'brings in cash' : 'takes the most cash'}.`),
      seconds: 80,
    };
  }),
];
/** Used by the tests, which work the profiles out again from the table. */
export const businessNames: readonly string[] = KINDS.map((k) => k.name);
