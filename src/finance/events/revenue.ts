/** Revenue timing: cash that comes before the work, work that comes before the cash, and how much of it counts. */
import { $, a, by, count, cr, dr, event, money, pct, rate, TAX, years, type EventKind, type Values } from './kit';

const group = 'Revenue timing';
/** "6 months", or "month" when only one is left. */
const left = (v: Values): string => (v.months === 11 ? 'month' : `${12 - v.months} months`);

export const REVENUE: EventKind[] = [
  event({
    id: 'customer-prepays', group, name: 'A customer pays a year up front', level: 2, skill: 'acct.accrual',
    inputs: [money('amount', 'Paid up front', 120, 60, 240, 12), money('cost', 'Cost of providing the service', 40, 10, 50, 10), TAX],
    stages: [
      {
        name: 'The cash comes in',
        ask: (v) => `A customer pays a software company ${$(v.amount)} today for a year of service that has not started yet. The tax will be due when the revenue counts. Walk me through the three statements.`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('deferredRevenue', v.amount)] }),
        why: (v) => ({ 'bs.deferredRevenue': `The company owes the customer a year of service, worth ${$(v.amount)}.` }),
        say: (v) => `Nothing goes on the income statement, because the company has not done anything for the customer yet. On the cash flow statement, deferred revenue is up ${$(v.amount)}, so cash from operations is up ${$(v.amount)}. On the balance sheet, cash and deferred revenue are both up ${$(v.amount)}. Deferred revenue is a liability because the company owes the service, and would owe the money back if it never delivered.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.amount, note: 'The cash is in, and the service is still owed. Revenue counts as the service is delivered.' },
          { line: 'bs.receivables', value: v.amount, note: 'Receivables are for customers who owe the company. Here the company owes the customer, so it is deferred revenue.' },
        ],
        still: () => ({ 'is.revenue': 'The service has not started, so nothing has been earned.', 'bs.receivables': 'The customer has already paid, so it owes nothing.' }),
      },
      {
        name: 'The service is delivered',
        ask: (v) => `A year ago a customer prepaid ${$(v.amount)} for a year of service. The company has now delivered all of it, at a cost of ${$(v.cost)} in cash. The tax is due now, at ${pct(v.tax)}. What moves this year?`,
        entry: (v) => ({ postings: [dr('deferredRevenue', v.amount), cr('revenue', v.amount), dr('cogs', v.cost), cr('cash', v.cost)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `The service has been delivered, so the ${$(v.amount)} counts as revenue now.`,
          'is.cogs': `Providing the service cost ${$(v.cost)}.`,
          'bs.deferredRevenue': `The ${$(v.amount)} of service it owed has been delivered.`,
        }),
        say: (v, c) => `Now the revenue counts. Revenue is up ${$(v.amount)} and costs are up ${$(v.cost)}, so pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement I take off the ${$(v.amount)} fall in deferred revenue, because that cash came in last year. Cash is ${by(c.cash)}, which is this year’s costs${c.tax ? ' and tax' : ''}. On the balance sheet, deferred revenue is down ${$(v.amount)}, retained earnings are ${by(c.ni)}, and both sides are ${by(c.assets)}.`,
        slips: (v) => [{ line: 'cf.deferredRevenue', value: 0, note: `The ${$(v.amount)} is in net income this year, and the cash came in last year. It has to come off here or it is counted twice.` }],
        still: () => ({ 'bs.receivables': 'The customer paid a year ago, so it owes nothing.' }),
      },
    ],
  }),

  event({
    id: 'subscription', group, name: 'Sells yearly memberships partway through the year', level: 2, skill: 'acct.accrual',
    inputs: [money('amount', 'Memberships sold', 24, 12, 120, 12), count('months', 'Months delivered by year end', 6, 1, 11, 1), TAX],
    stages: [
      {
        name: 'By year end',
        ask: (v) => `A gym chain sells ${$(v.amount)} of one-year memberships and collects the cash up front. By year end, ${v.months} of the 12 months ${v.months === 1 ? 'has' : 'have'} passed. Tax is due at ${pct(v.tax)} when revenue counts. What do this year’s statements show?`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('revenue', (v.amount * v.months) / 12), cr('deferredRevenue', (v.amount * (12 - v.months)) / 12)], tax: v.tax }),
        why: (v, c) => ({
          'is.revenue': `The gym has delivered ${v.months} of the 12 months, so ${$(c.of('is.revenue'))} of the ${$(v.amount)} counts.`,
          'cf.deferredRevenue': `Members paid ${$(c.of('cf.deferredRevenue'))} for the ${left(v)} still to come. It is not revenue yet, so it is added here.`,
          'bs.deferredRevenue': `The gym still owes members ${12 - v.months} of the 12 months, or ${$(c.of('bs.deferredRevenue'))}.`,
        }),
        say: (v, c) => `Only the months delivered count. The gym has provided ${v.months} of 12, so revenue is ${$(c.of('is.revenue'))} of the ${$(v.amount)}, and net income is ${by(c.ni)}. The other ${$(c.of('bs.deferredRevenue'))} is deferred revenue: members have paid for it and the gym still owes it. On the cash flow statement, net income plus that deferred revenue makes cash ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, against deferred revenue and retained earnings on the other side.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.amount, note: `Members paid for 12 months and got ${v.months}. Only the months delivered count.` },
          { line: 'bs.deferredRevenue', value: v.amount, note: `Some of it has been delivered already. The gym only owes the ${left(v)} still to come.` },
        ],
        still: () => ({ 'bs.receivables': 'Members paid up front, so nobody owes the gym anything.' }),
      },
      {
        name: 'The rest of the months',
        ask: (v) => `At the start of the year a gym chain owed its members ${$((v.amount * (12 - v.months)) / 12)} of memberships they had already paid for. It has now delivered them. The tax is due now, at ${pct(v.tax)}. What moves this year?`,
        entry: (v) => { const rest = (v.amount * (12 - v.months)) / 12; return { postings: [dr('deferredRevenue', rest), cr('revenue', rest)], tax: v.tax }; },
        why: (v, c) => ({
          'is.revenue': `The gym delivered the memberships it still owed, so the ${$(c.of('is.revenue'))} paid for them counts now.`,
          'bs.deferredRevenue': `The gym no longer owes the ${$(c.of('is.revenue'))} of memberships.`,
        }),
        say: (v, c) => `The last ${$(c.of('is.revenue'))} has been earned, so it moves from deferred revenue to revenue. Net income is ${by(c.ni)}. No customer pays anything this year, so on the cash flow statement the ${$(c.of('is.revenue'))} fall in deferred revenue comes off, and cash is ${by(c.cash)}${c.cash ? ', which is the tax' : ''}. On the balance sheet, deferred revenue is down ${$(c.of('is.revenue'))}, retained earnings are ${by(c.ni)} and cash is ${by(c.cash)}.`,
        slips: (v, c) => [{ line: 'bs.cash', value: c.of('is.revenue'), note: 'Members paid last year. No cash comes in from them this year.' }],
        still: () => ({ 'bs.receivables': 'Members paid last year, so nobody owes the gym anything.' }),
      },
    ],
  }),

  event({
    id: 'gift-cards', group, name: 'Sells gift cards', level: 3, skill: 'acct.accrual',
    inputs: [money('amount', 'Gift cards sold', 100, 50, 200, 10), rate('used', 'Share that gets used', 0.9, 0.8, 0.95, 0.05), rate('cost', 'Cost of goods, share of price', 0.6, 0.4, 0.7, 0.1), TAX],
    stages: [
      {
        name: 'Sells the cards',
        ask: (v) => `A store sells ${$(v.amount)} of gift cards for cash in December. Nobody has used one yet. Assume no tax is due until they are used. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('cash', v.amount), cr('deferredRevenue', v.amount)] }),
        why: (v) => ({
          'cf.deferredRevenue': `Shoppers paid ${$(v.amount)} and have not picked anything yet, so the cash is in before the revenue.`,
          'bs.deferredRevenue': `The store owes ${$(v.amount)} of goods to whoever holds the cards.`,
        }),
        say: (v) => `Selling a gift card is not a sale yet. The store has taken ${$(v.amount)} and owes ${$(v.amount)} of goods to whoever holds the cards, so the income statement does not move. On the cash flow statement, deferred revenue is up ${$(v.amount)}, so cash from operations is up ${$(v.amount)}. On the balance sheet, cash and deferred revenue are both up ${$(v.amount)}. Revenue comes when people use the cards.`,
        slips: (v) => [{ line: 'is.revenue', value: v.amount, note: 'The store has the cash and still owes the goods. Revenue counts when the cards are used.' }],
        still: () => ({ 'is.revenue': 'Nobody has picked out any goods yet, so nothing has been sold.', 'bs.inventory': 'The goods are still on the shelf.' }),
      },
      {
        name: 'Shoppers use them',
        ask: (v) => `Shoppers use ${$(v.amount * v.used)} of a store’s gift cards, which were sold last year. The goods they take had cost the store ${$(v.amount * v.used * v.cost)}. The tax is due now, at ${pct(v.tax)}. Walk me through it.`,
        entry: (v) => { const used = v.amount * v.used; return { postings: [dr('deferredRevenue', used), cr('revenue', used), dr('cogs', used * v.cost), cr('inventory', used * v.cost)], tax: v.tax }; },
        why: (v, c) => ({
          'is.revenue': `Shoppers took ${$(c.of('is.revenue'))} of goods, so now it counts as a sale.`,
          'is.cogs': `Those goods had cost the store ${$(c.of('is.cogs'))}.`,
          'bs.deferredRevenue': `The store has handed over ${$(c.of('is.revenue'))} of the goods it owed.`,
          'bs.inventory': `Goods that cost ${$(c.of('is.cogs'))} left the shelf.`,
        }),
        say: (v, c) => `Now it is a sale. Revenue is up ${$(c.of('is.revenue'))} and cost of goods sold is up ${$(c.of('is.cogs'))}, so net income is ${by(c.ni)}. On the cash flow statement, I add back the ${$(c.of('is.cogs'))} of inventory and take off the ${$(c.of('is.revenue'))} of deferred revenue, because shoppers paid last year. Cash is ${by(c.cash)}${c.cash ? ', which is the tax' : ''}. On the balance sheet, inventory and deferred revenue both come down, and retained earnings are ${by(c.ni)}.`,
        slips: (v, c) => [{ line: 'bs.cash', value: c.of('is.revenue') - c.tax, note: 'Nobody pays at the register. The cash came in when the cards were sold.' }],
        still: () => ({ 'bs.receivables': 'The cards were paid for when they were sold.' }),
      },
      {
        name: 'The rest are never used',
        ask: (v) => `Years later, ${$(v.amount * (1 - v.used))} of a store’s gift cards are still unused, and it has become clear that nobody will ever use them. The store had not counted on that. Assume the tax is due now, at ${pct(v.tax)}. What happens?`,
        entry: (v) => { const rest = v.amount * (1 - v.used); return { postings: [dr('deferredRevenue', rest), cr('revenue', rest)], tax: v.tax }; },
        why: (v, c) => ({
          'is.revenue': `Nobody is coming for the last ${$(c.of('is.revenue'))}, so the store can count it as earned. If the law makes a store hand unused balances to the state, it cannot.`,
          'cf.deferredRevenue': `The ${$(c.of('is.revenue'))} came in when the cards were sold, so no cash comes in now and it comes off.`,
          'bs.deferredRevenue': `The store no longer expects to hand over ${$(c.of('is.revenue'))} of goods.`,
        }),
        say: (v, c) => `The last ${$(c.of('is.revenue'))} of deferred revenue becomes revenue, because the store no longer expects to owe anyone goods for it. The trade calls this breakage. It has no cost against it, so net income is ${by(c.ni)}. The cards were paid for long ago, so cash is ${by(c.cash)}${c.cash ? ', which is the tax' : ''}. A store with a long record would estimate breakage early and count it as the other cards are used.${c.cash ? ' In practice US tax is due by the year after the sale, so cash would not move now.' : ''}`,
        slips: (v, c) => [{ line: 'is.cogs', value: c.of('is.revenue') * v.cost, note: 'Nobody took any goods, so there is no cost.' }],
        still: () => ({ 'is.cogs': 'Nobody took any goods, so there is no cost.', 'bs.inventory': 'No goods leave the shelf.' }),
      },
    ],
  }),

  event({
    id: 'customer-deposit', group, name: 'Takes a deposit on a machine', level: 2, skill: 'acct.accrual',
    inputs: [money('price', 'Price of the machine', 50, 40, 100, 10), money('deposit', 'Deposit', 10, 5, 20, 5), money('cost', 'What it cost to make', 30, 10, 35, 5), TAX],
    stages: [
      {
        name: 'The deposit',
        ask: (v) => `A customer orders ${a($(v.price))} machine and puts down ${a($(v.deposit))} deposit today. The machine ships in three months, and the tax is due then. What moves today?`,
        entry: (v) => ({ postings: [dr('cash', v.deposit), cr('deferredRevenue', v.deposit)] }),
        why: (v) => ({
          'cf.deferredRevenue': `The customer paid ${$(v.deposit)} before getting anything, so the cash is in ahead of the revenue.`,
          'bs.deferredRevenue': `The company owes the customer a machine, or the ${$(v.deposit)} back.`,
        }),
        say: (v) => `The machine has not shipped, so there is no revenue and the income statement does not move. On the cash flow statement, the ${$(v.deposit)} deposit comes in through deferred revenue, so cash from operations is up ${$(v.deposit)}. On the balance sheet, cash and deferred revenue are both up ${$(v.deposit)}, because the company now owes the customer a machine. The other ${$(v.price - v.deposit)} does not appear anywhere yet.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.deposit, note: 'A deposit is money for a machine the customer does not have yet. It counts as revenue when the machine ships.' },
          { line: 'bs.receivables', value: v.price - v.deposit, note: 'The customer does not owe the rest until the machine is delivered.' },
        ],
        still: () => ({ 'is.revenue': 'The machine has not shipped.', 'is.taxCurrent': 'The tax is due when the machine ships.', 'bs.receivables': 'The customer owes the rest only once it has the machine.' }),
      },
      {
        name: 'The machine ships',
        ask: (v) => `A company delivers ${a($(v.price))} machine. The customer had put down ${$(v.deposit)} when it ordered, and pays the rest today. The machine had cost ${$(v.cost)} to make and was in inventory. The tax is due now, at ${pct(v.tax)}. Walk me through it.`,
        entry: (v) => ({ postings: [dr('cash', v.price - v.deposit), dr('deferredRevenue', v.deposit), cr('revenue', v.price), dr('cogs', v.cost), cr('inventory', v.cost)], tax: v.tax }),
        why: (v) => ({
          'is.revenue': `The machine was delivered, so the whole ${$(v.price)} counts, deposit included.`,
          'is.cogs': `The machine had cost ${$(v.cost)} to make.`,
          'cf.deferredRevenue': `The ${$(v.deposit)} deposit is in revenue now, and that cash came in earlier, so it comes off.`,
          'bs.inventory': `The machine left inventory, where it was carried at ${$(v.cost)}.`,
          'bs.deferredRevenue': `The customer has its machine, so the ${$(v.deposit)} deposit is no longer owed.`,
        }),
        say: (v, c) => `The whole ${$(v.price)} is revenue today, deposit included. After ${$(v.cost)} of cost, pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. On the cash flow statement, I add back ${$(v.cost)} of inventory and take off the ${$(v.deposit)} deposit, which came in months ago. Cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, inventory is down ${$(v.cost)}, deferred revenue is down ${$(v.deposit)}, and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [{ line: 'is.revenue', value: v.price - v.deposit, note: `That leaves the deposit out. It was never revenue before, so the full ${$(v.price)} counts today.` }],
        still: () => ({ 'bs.receivables': 'The customer paid the rest on delivery, so nothing is owed.' }),
      },
    ],
  }),

  event({
    id: 'contract-signed', group, name: 'Signs a big contract', level: 1, skill: 'acct.accrual',
    inputs: [money('total', 'Contract value', 60, 30, 150, 30), years('years', 'Length', 3, 2, 5, 1), TAX],
    stages: [
      {
        name: 'The signing',
        ask: (v) => `A consulting firm signs ${a(v.years)}-year, ${$(v.total)} contract today. No work has been done, no money has changed hands, and nothing is due from the client yet. Walk me through the three statements.`,
        entry: () => ({ postings: [] }),
        say: () => 'Nothing moves on any of the three statements. A signed contract is a promise on both sides. The firm has done no work, so there is no revenue. The client has not paid and owes nothing yet, so there is no cash, no receivable and no deferred revenue. I would still want to know about it, because it changes what I expect for the next few years.',
        slips: (v) => [
          { line: 'is.revenue', value: v.total, note: 'Signing earns nothing. Revenue comes as the work is done.' },
          { line: 'bs.receivables', value: v.total, note: 'Nothing is due from the client yet. The client would owe the money now only if the contract made it due at signing.' },
          { line: 'bs.deferredRevenue', value: v.total, note: 'Deferred revenue is recorded when the client pays, or when payment is due, before the work is done. Here nothing has been paid and nothing is due.' },
        ],
        still: () => ({ 'is.revenue': 'No work has been done.', 'bs.receivables': 'The client owes nothing until some work is done.', 'bs.deferredRevenue': 'The client has not paid anything ahead of time.' }),
      },
      {
        name: 'The first year of work',
        ask: (v) => `A consulting firm is one year into ${a(v.years)}-year, ${$(v.total)} contract. It has done that year’s share of the work and been paid for it. Ignore its costs. The tax rate is ${pct(v.tax)}. What do the statements show?`,
        entry: (v) => ({ postings: [dr('cash', v.total / v.years), cr('revenue', v.total / v.years)], tax: v.tax }),
        why: (v) => ({ 'is.revenue': `One of ${v.years} years of work is done, so ${$(v.total / v.years)} of the ${$(v.total)} counts.` }),
        say: (v, c) => `One of the ${v.years} years is done, so ${$(v.total / v.years)} of the ${$(v.total)} counts as revenue this year. At ${a(pct(v.tax))} tax rate, net income is ${by(c.ni)}. The client has paid for the year, so there is nothing to adjust on the cash flow statement and cash is ${by(c.cash)}. On the balance sheet, cash and retained earnings are both ${by(c.ni)}. The remaining ${$(v.total - v.total / v.years)} is still on none of the three statements. A public company usually lists it in the notes.`,
        slips: (v) => [{ line: 'is.revenue', value: v.total, note: `That is the whole contract. Only one of ${v.years} years of work has been done.` }],
        still: (v) => ({ 'bs.receivables': 'The client has paid for the work done so far.', 'bs.deferredRevenue': `The client has not paid ahead for the other ${v.years - 1 === 1 ? 'year' : 'years'}.` }),
      },
    ],
  }),

  event({
    id: 'builder-contract', group, name: 'Is partway through a building job', level: 3, skill: 'acct.accrual',
    inputs: [money('total', 'Contract price', 200, 200, 400, 50), rate('done', 'Share of the job done', 0.4, 0.3, 0.6, 0.1), rate('cost', 'Cost, share of price', 0.8, 0.7, 0.9, 0.05), money('paid', 'Paid by the customer so far', 50, 20, 50, 10), TAX],
    stages: [{
      ask: (v) => `A builder has ${a($(v.total))} contract. At year end the job is ${pct(v.done)} done and has cost ${$(v.total * v.done * v.cost)} in cash so far. The customer has paid ${$(v.paid)}. The customer controls the work as it is built, the share done measures the progress, and the builder has an unconditional right to be paid for the work done, so the unpaid part is a receivable. The tax rate is ${pct(v.tax)}. What do the builder’s statements show?`,
      entry: (v) => {
        const earned = v.total * v.done, cost = earned * v.cost;
        return { postings: [cr('revenue', earned), dr('cogs', cost), dr('receivables', earned - v.paid), dr('cash', v.paid - cost)], tax: v.tax };
      },
      why: (v, c) => ({
        'is.revenue': `The job is ${pct(v.done)} done, so ${pct(v.done)} of the ${$(v.total)} price counts.`,
        'is.cogs': `The work done so far cost ${$(c.of('is.cogs'))}.`,
        'cf.receivables': `The builder has earned ${$(c.of('is.revenue'))} and collected ${$(v.paid)}, so ${$(-c.of('cf.receivables'))} is still to come.`,
        'bs.receivables': `For work already done, ${$(c.of('bs.receivables'))} is still to be collected, whether or not the bill has gone out.`,
      }),
      say: (v, c) => `On a long job, revenue follows the work. The job is ${pct(v.done)} done, so revenue is ${$(c.of('is.revenue'))}. After ${$(c.of('is.cogs'))} of costs, pre-tax income is up ${$(c.pre)} and net income is ${by(c.ni)}. The customer has paid only ${$(v.paid)}, so on the cash flow statement ${$(c.of('bs.receivables'))} comes off, and cash is ${by(c.cash)}. On the balance sheet, receivables are up ${$(c.of('bs.receivables'))} and retained earnings are ${by(c.ni)}. A builder can show a profit and still run short of cash.`,
      slips: (v) => [
        { line: 'is.revenue', value: v.paid, note: 'That is the cash. Revenue follows how much of the job is done.' },
        { line: 'is.revenue', value: v.total, note: `The whole price counts only when the whole job is done. It is ${pct(v.done)} done.` },
      ],
      still: () => ({ 'bs.deferredRevenue': 'The builder has done more work than it has been paid for, so it owes the customer nothing.', 'bs.inventory': 'The cost of the finished part of the job is already an expense.' }),
    }],
  }),

  event({
    id: 'marketplace-net', group, name: 'Runs a marketplace and keeps a fee', level: 3, skill: 'acct.accrual',
    inputs: [money('sales', 'What shoppers pay', 100, 50, 300, 50), rate('fee', 'Fee the marketplace keeps', 0.15, 0.1, 0.3, 0.05), TAX],
    stages: [
      {
        name: 'Shoppers pay',
        ask: (v) => `An online marketplace takes ${$(v.sales)} from shoppers for goods that other people sell on its site. It keeps ${a(pct(v.fee))} fee and will pay the sellers the rest next week. The tax rate is ${pct(v.tax)}. Walk me through the three statements.`,
        entry: (v) => ({ postings: [dr('cash', v.sales), cr('revenue', v.sales * v.fee), cr('payables', v.sales * (1 - v.fee))], tax: v.tax }),
        why: (v, c) => ({
          'is.revenue': `The marketplace earned its ${pct(v.fee)} fee, ${$(c.of('is.revenue'))}. The rest of the ${$(v.sales)} belongs to the sellers.`,
          'cf.payables': `The marketplace is still holding ${$(c.of('cf.payables'))} that it owes the sellers.`,
          'bs.payables': `It owes the sellers ${$(c.of('bs.payables'))}.`,
        }),
        say: (v, c) => `Revenue is only the fee, ${$(c.of('is.revenue'))}, because the goods belong to the sellers and the marketplace just connects the two sides. Net income is ${by(c.ni)}. On the cash flow statement, the ${$(c.of('bs.payables'))} it owes the sellers is still in its account, so cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, payables are up ${$(c.of('bs.payables'))}, and retained earnings are ${by(c.ni)}. Most of that cash leaves next week.`,
        slips: (v) => [{ line: 'is.revenue', value: v.sales, note: 'That is what shoppers spent. The marketplace only arranges the sale and never controls the goods before they reach the shopper, so only its fee is revenue.' }],
        still: () => ({ 'is.cogs': 'The marketplace never owned the goods, so it has no cost of goods sold.', 'bs.inventory': 'The goods belong to the sellers.' }),
      },
      {
        name: 'Pays the sellers',
        ask: (v) => `The marketplace now pays its sellers the ${$(v.sales * (1 - v.fee))} it was holding for them. What moves?`,
        entry: (v) => ({ postings: [dr('payables', v.sales * (1 - v.fee)), cr('cash', v.sales * (1 - v.fee))] }),
        why: (v) => ({ 'cf.payables': `The sellers get the ${$(v.sales * (1 - v.fee))} that was theirs all along.`, 'bs.payables': `The marketplace no longer owes the sellers their ${$(v.sales * (1 - v.fee))}.` }),
        say: (v, c) => `The income statement does not move, because this money was never the marketplace’s revenue or its cost. On the cash flow statement, payables fall by ${$(-c.cash)}, so cash from operations is down ${$(-c.cash)}. On the balance sheet, cash and payables are both down ${$(-c.cash)}. When I look at a marketplace, I check how much of its cash is owed to sellers before I call it cash rich.`,
        slips: (v) => [{ line: 'is.cogs', value: v.sales * (1 - v.fee), note: 'The marketplace is passing on money it held for the sellers. It never owned the goods, so this is no cost of its own.' }],
        still: () => ({ 'is.cogs': 'The marketplace is only passing on money it was holding for the sellers.' }),
      },
    ],
  }),
];
