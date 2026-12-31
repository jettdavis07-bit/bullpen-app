/** Buying companies: what the price paid turns into on the buyer’s books. */
import { $, a, by, cr, dr, event, money, pct, rate, TAX, TAXED, years, type EventKind, type Values } from './kit';
import { INSIDE_THE_PRICE } from './words';

const group = 'Buying companies';
/** Goodwill: what is left of the price after everything that can be named, less what is owed. */
const goodwill = {
  withDebt: (v: Values): number => v.price + v.debt - v.equipment,
  withList: (v: Values): number => v.price - v.ppe - v.intangibles * (1 - v.tax),
};
/** How long the bought company’s equipment lasts in the debt-funded deal. */
const LIFE = 10;
/** Lines people reach for when the buyer pays cash for a whole company. */
const WITH_THE_COMPANY = {
  'cf.capex': INSIDE_THE_PRICE,
  'bs.investments': 'The buyer has control, so the target goes on line by line. That line is for stakes without control.',
};

export const ACQUISITIONS: EventKind[] = [
  event({
    id: 'buy-company-cash', group, name: 'Buys a company with cash', level: 2, skill: 'acct.gw',
    inputs: [money('price', 'Price', 100, 80, 200, 20), money('equipment', 'Its equipment is worth', 50, 30, 60, 10), money('inventory', 'Its inventory is worth', 10, 5, 15, 5)],
    stages: [{
      ask: (v) => `A company buys one of its suppliers for ${$(v.price)} in cash. The supplier has ${$(v.equipment)} of equipment and ${$(v.inventory)} of inventory, both on its books at what they are worth, and it owes nothing. What happens on the buyer’s three statements on the day of the deal?`,
      entry: (v) => ({ postings: [dr('ppe', v.equipment, 'acquisitions'), dr('inventory', v.inventory, 'acquisitions'), dr('goodwill', v.price - v.equipment - v.inventory, 'acquisitions'), cr('cash', v.price)] }),
      why: (v) => ({
        'cf.acquisitions': `The buyer paid ${$(v.price)} for the whole company, and all of it goes on this one line.`,
        'bs.inventory': `The supplier’s ${$(v.inventory)} of goods belong to the buyer now.`,
        'bs.ppe': `The supplier’s equipment comes over at the ${$(v.equipment)} it is worth.`,
        'bs.goodwill': `The buyer paid ${$(v.price)} for things worth ${$(v.equipment + v.inventory)}. The other ${$(v.price - v.equipment - v.inventory)} is goodwill.`,
      }),
      say: (v) => `Nothing happens on the income statement on the day of the deal. On the cash flow statement, ${$(v.price)} goes out under investing. On the balance sheet, the buyer takes on ${$(v.equipment)} of equipment and ${$(v.inventory)} of inventory. It paid ${$(v.price)}, so the ${$(v.price - v.equipment - v.inventory)} that is left over goes on as goodwill. Cash is down ${$(v.price)} and the other assets are up ${$(v.price)}, so total assets do not change. Public companies do not amortize goodwill, but they test it every year.`,
      slips: (v) => [
        { line: 'bs.goodwill', value: v.price, note: `That is the whole price. The buyer got ${$(v.equipment + v.inventory)} of equipment and goods for it, so goodwill is only the rest.` },
        { line: 'cf.capex', value: -v.equipment, note: 'The equipment came as part of a company, so it is inside the price, under acquisitions.' },
        { line: 'cf.inventory', value: -v.inventory, note: 'The goods came with the company, so they are inside the price. Buying them did not use operating cash.' },
      ],
      still: () => ({ ...WITH_THE_COMPANY, 'cf.inventory': 'The goods came with the company, so they are inside the price, under investing.', 'is.amortization': 'Public companies do not amortize goodwill, and nothing else here needs it.' }),
    }],
  }),

  event({
    id: 'buy-company-stock', group, name: 'Buys a company with its own shares', level: 2, skill: 'ma.structure',
    inputs: [money('price', 'Value of the shares given', 400, 300, 600, 50), money('equipment', 'Its equipment is worth', 250, 150, 250, 50)],
    stages: [{
      ask: (v) => `A company buys another by giving its owners ${$(v.price)} of new shares. The target has equipment worth ${$(v.equipment)}, the same as on its books, and owes nothing. What happens on the buyer’s three statements on the day of the deal?`,
      entry: (v) => ({ postings: [dr('ppe', v.equipment, 'none'), dr('goodwill', v.price - v.equipment, 'none'), cr('commonStock', v.price, 'none')] }),
      why: (v) => ({
        'bs.ppe': `The target’s equipment comes over at the ${$(v.equipment)} it is worth.`,
        'bs.goodwill': `The buyer gave ${$(v.price)} of shares for equipment worth ${$(v.equipment)}. The other ${$(v.price - v.equipment)} is goodwill.`,
        'bs.commonStock': `The new shares are worth ${$(v.price)} on the day of the deal, so that is what goes on.`,
      }),
      say: (v) => `No cash changes hands, so the cash flow statement is empty, and a note to the statements describes the deal. Nothing happens on the income statement that day either. It is all on the balance sheet. The equipment comes on at ${$(v.equipment)}, and goodwill is the other ${$(v.price - v.equipment)} of the price. Across from them, common stock is up ${$(v.price)}. The buyer keeps its cash, but it has more shares now, so its old shareholders own a smaller part of a bigger company.`,
      slips: (v) => [
        { line: 'cf.acquisitions', value: -v.price, note: 'The buyer paid in shares. With no cash paid, nothing shows on the cash flow statement.' },
        { line: 'cf.stockIssued', value: v.price, note: 'The new shares went to the sellers, and nobody paid cash for them.' },
        { line: 'bs.goodwill', value: v.price, note: `That is the whole price. Take off the ${$(v.equipment)} of equipment the buyer got.` },
      ],
      still: () => ({ 'bs.investments': WITH_THE_COMPANY['bs.investments'], 'cf.acquisitions': 'The buyer paid in shares, so no cash went out.', 'cf.stockIssued': 'The new shares went to the sellers, and nobody paid cash for them.' }),
    }],
  }),

  event({
    id: 'buy-company-debt', group, name: 'Buys a company with borrowed money', level: 3, skill: 'ma.accretion',
    inputs: [
      // Whatever the dials say, the price is about three to six times EBITDA, as it would be for a business like this, and the first year ends with a profit.
      money('price', 'Price, all borrowed', 300, 300, 450, 50), money('equipment', 'Its equipment is worth', 150, 100, 200, 50), rate('rate', 'Interest rate', 0.08, 0.05, 0.1, 0.01),
      money('revenue', 'Its revenue', 200, 200, 220, 10), money('costs', 'Its running costs', 130, 120, 130, 10), TAX,
    ],
    stages: [
      {
        name: 'The day of the deal',
        ask: (v) => `A company borrows ${$(v.price)} and buys a services business with it the same day. The business has equipment worth ${$(v.equipment)}, the same as on its books, and owes nothing. What happens on the buyer’s three statements that day?`,
        entry: (v) => ({ postings: [dr('ppe', v.equipment, 'acquisitions'), dr('goodwill', v.price - v.equipment, 'acquisitions'), cr('debt', v.price, 'debtIssued')] }),
        why: (v) => ({
          'cf.acquisitions': `The sellers got ${$(v.price)} of cash for the business.`,
          'bs.ppe': `The equipment comes over at the ${$(v.equipment)} it is worth.`,
          'bs.goodwill': `The buyer paid ${$(v.price)} for equipment worth ${$(v.equipment)}. The other ${$(v.price - v.equipment)} is goodwill.`,
        }),
        say: (v) => `On the cash flow statement, ${$(v.price)} comes in from lenders under financing and goes straight out to the sellers under investing, so cash does not change. On the balance sheet, the buyer takes on the equipment at ${$(v.equipment)}, and the other ${$(v.price - v.equipment)} of the price is goodwill. Debt is up ${$(v.price)}, so both sides grow by the same amount. Nothing touches the income statement yet. The target’s sales, its depreciation and the interest all start from here.`,
        slips: (v) => [
          { line: 'bs.cash', value: -v.price, note: 'The loan brought in as much as the deal cost, so cash is where it started.' },
          { line: 'is.interestExpense', value: v.price * v.rate, note: 'That is the first year of interest. On the day of the deal none has built up.' },
        ],
        still: () => ({ ...WITH_THE_COMPANY, 'is.interestExpense': 'The loan was only just taken out.', 'is.revenue': 'The target’s sales count from now on. What it sold before belongs to its old owners.' }),
      },
      {
        name: 'The first year together',
        ask: (v) => `A company bought a services business a year ago with ${$(v.price)} of debt at ${pct(v.rate)}. This year the business had ${$(v.revenue)} of revenue and ${$(v.costs)} of running costs, all in cash. Its ${$(v.equipment)} of equipment lasts ${LIFE} years. The tax rate is ${pct(v.tax)}. What did the deal add to the buyer’s three statements this year?`,
        entry: (v) => ({
          postings: [
            dr('cash', v.revenue), cr('revenue', v.revenue), dr('sga', v.costs), cr('cash', v.costs),
            dr('depreciation', v.equipment / LIFE), cr('ppe', v.equipment / LIFE, 'da'), dr('interestExpense', v.price * v.rate), cr('cash', v.price * v.rate),
          ],
          tax: v.tax,
        }),
        why: (v) => ({
          'is.revenue': `The buyer owns the business, so all ${$(v.revenue)} of its sales count.`,
          'is.sga': `Running the business cost ${$(v.costs)}.`,
          'is.depreciation': `${$(v.equipment)} of equipment over ${LIFE} years is ${$(v.equipment / LIFE)} a year.`,
          'is.interestExpense': `${pct(v.rate)} of the ${$(v.price)} borrowed is ${$(v.price * v.rate)}.`,
          'cf.da': `The equipment was paid for with the company, so the ${$(v.equipment / LIFE)} of depreciation used no cash and goes back.`,
          'bs.ppe': `One year of ${LIFE} is used up, so the equipment is carried at ${$(v.equipment / LIFE)} less.`,
        }),
        say: (v, c) => `The business adds ${$(v.revenue - v.costs)} of EBITDA. Take off ${$(v.equipment / LIFE)} of depreciation and ${$(v.price * v.rate)} of interest, and pre-tax income is ${by(c.pre)}. After tax, net income is ${by(c.ni)}. I add back the depreciation, so cash is ${by(c.cash)}. On the balance sheet, cash is ${by(c.cash)}, PP&E is down ${$(v.equipment / LIFE)} and retained earnings are ${by(c.ni)}. No new shares were sold, so all of that profit adds to earnings per share. As in most interviews, all the interest is deducted, though US law can limit that.`,
        slips: (v) => [
          { line: 'is.preTax', value: v.revenue - v.costs - v.equipment / LIFE, note: `You left out the interest. The deal was paid for with debt, and that costs ${$(v.price * v.rate)} a year.` },
          { line: 'is.amortization', value: (v.price - v.equipment) / LIFE, note: 'Public companies do not amortize goodwill. It stays where it is unless it is written down.' },
        ],
        still: () => ({ 'bs.goodwill': 'Public companies do not amortize goodwill. It stays where it is unless it is written down.', 'bs.debt': 'The interest was paid, and none of the loan was.', 'is.amortization': 'Public companies do not amortize goodwill, and the deal brought no other intangible assets.' }),
      },
    ],
  }),

  event({
    id: 'buy-company-with-debt', group, name: 'Buys a company that has debt', level: 3, skill: 'ev.bridge',
    inputs: [money('price', 'Price of the shares', 100, 100, 200, 20), money('debt', 'Debt it still owes', 40, 20, 60, 10), money('equipment', 'Its equipment is worth', 100, 60, 100, 10)],
    stages: [{
      ask: (v) => `A company pays ${$(v.price)} in cash for all the shares of a target. The target has equipment worth ${$(v.equipment)}, the same as on its books, and ${a($(v.debt))} loan that stays in place after the deal. What happens on the buyer’s three statements that day?`,
      entry: (v) => ({ postings: [dr('ppe', v.equipment, 'acquisitions'), dr('goodwill', goodwill.withDebt(v), 'acquisitions'), cr('debt', v.debt, 'acquisitions'), cr('cash', v.price)] }),
      why: (v) => ({
        'cf.acquisitions': `Only the ${$(v.price)} paid for the shares was cash. The loan came along without any money moving.`,
        'bs.ppe': `The target’s equipment comes over at the ${$(v.equipment)} it is worth.`,
        'bs.goodwill': `The buyer paid ${$(v.price)} and took on ${$(v.debt)} of debt, ${$(v.price + v.debt)} in all, for equipment worth ${$(v.equipment)}. The rest is goodwill.`,
        'bs.debt': `The target still owes its ${$(v.debt)} loan, and the buyer’s statements now include the target.`,
      }),
      say: (v) => `The buyer paid ${$(v.price)} for the shares and also took on ${$(v.debt)} of debt, so the business really cost ${$(v.price + v.debt)}. The ${$(v.price)} is equity value and the ${$(v.price + v.debt)} is enterprise value. On the cash flow statement only the ${$(v.price)} shows, under investing, because no lender handed over cash. On the balance sheet, equipment is up ${$(v.equipment)}, goodwill is up ${$(goodwill.withDebt(v))} and debt is up ${$(v.debt)}. With cash down ${$(v.price)}, both sides grow by ${$(v.debt)}.`,
      slips: (v) => [
        { line: 'bs.goodwill', value: v.price - v.equipment, note: `You forgot the loan. Taking on ${$(v.debt)} of debt is part of what the buyer paid, so goodwill is higher by that much.` },
        { line: 'cf.debtIssued', value: v.debt, note: 'The target borrowed this money before the deal. No lender hands over cash now.' },
        { line: 'cf.acquisitions', value: -(v.price + v.debt), note: `The loan is part of what the business cost, but no cash was paid for it. Only the ${$(v.price)} for the shares went out.` },
      ],
      still: () => ({ ...WITH_THE_COMPANY, 'cf.debtIssued': 'The target borrowed this money before the deal, so no lender hands over cash now.', 'is.interestExpense': 'Interest on the loan counts from tomorrow.' }),
    }],
  }),

  event({
    id: 'buy-company-write-ups', group, name: 'Buys a company and splits up the price', level: 3, skill: 'ma.ppa',
    inputs: [
      money('price', 'Price', 500, 450, 800, 50), money('ppe', 'Its PP&E is worth', 300, 150, 300, 50), money('intangibles', 'Its customer list is worth', 100, 40, 150, 10),
      years('life', 'Years the list lasts', 10, 5, 10, 5), TAXED,
    ],
    stages: [
      {
        name: 'The day of the deal',
        ask: (v) => `A company buys all the shares of a target for ${$(v.price)} in cash. The target’s PP&E is worth ${$(v.ppe)}, the same as on its books. The buyer also finds a customer list worth ${$(v.intangibles)} that was never on the books, and the tax return cannot deduct it. The tax rate is ${pct(v.tax)}. What goes on the buyer’s statements that day?`,
        entry: (v) => ({
          postings: [
            dr('ppe', v.ppe, 'acquisitions'), dr('intangibles', v.intangibles, 'acquisitions'), dr('goodwill', goodwill.withList(v), 'acquisitions'),
            cr('dtl', v.intangibles * v.tax, 'acquisitions'), cr('cash', v.price),
          ],
        }),
        why: (v) => ({
          'cf.acquisitions': `The buyer paid ${$(v.price)} for the whole company, and all of it goes on this one line.`,
          'bs.ppe': `The target’s PP&E comes over at the ${$(v.ppe)} it is worth.`,
          'bs.intangibles': `The customer list is worth ${$(v.intangibles)}, so the buyer has to put it on the books.`,
          'bs.goodwill': `Start with the ${$(v.price)} price. Take off ${$(v.ppe)} of PP&E and ${$(v.intangibles)} for the list, and add the ${$(v.intangibles * v.tax)} of deferred tax. That leaves ${$(goodwill.withList(v))}.`,
          'bs.dtl': `The books will amortize the list and the tax return will not. Tax at ${pct(v.tax)} on that ${$(v.intangibles)} is ${$(v.intangibles * v.tax)}.`,
        }),
        say: (v) => `I split the price. PP&E takes ${$(v.ppe)} and the customer list ${$(v.intangibles)}. The books will amortize the list and the tax return will not, so a deferred tax liability of ${$(v.intangibles * v.tax)} goes on with it. Net of that, the buyer got ${$(v.ppe + v.intangibles * (1 - v.tax))}, and the rest of the price, ${$(goodwill.withList(v))}, is goodwill. On the cash flow statement, ${$(v.price)} goes out under investing. Both sides of the balance sheet grow by ${$(v.intangibles * v.tax)}, and net income does not change.`,
        slips: (v) => [
          { line: 'bs.goodwill', value: v.price - v.ppe - v.intangibles, note: `You left out the deferred tax. The liability of ${$(v.intangibles * v.tax)} makes what the buyer got worth less, so goodwill is higher by that much.` },
          { line: 'bs.goodwill', value: v.price - v.ppe, note: `The customer list has to come out of goodwill and go on its own line, at ${$(v.intangibles)}.` },
        ],
        still: () => ({ ...WITH_THE_COMPANY, 'is.taxDeferred': 'The deferred tax is set up as part of the deal, so it goes into goodwill and skips the income statement.', 'cf.deferredTax': 'The deferred tax came with the deal, so it does not go through operations.' }),
      },
      {
        name: 'The first year',
        ask: (v) => `A company bought a target last year and put its customer list on the books at ${$(v.intangibles)}, with a deferred tax liability of ${$(v.intangibles * v.tax)}. The list lasts ${v.life} years, and the tax return cannot deduct it. The tax rate is ${pct(v.tax)}. What does the first year of amortizing the list do?`,
        entry: (v) => ({ postings: [dr('amortization', v.intangibles / v.life), cr('intangibles', v.intangibles / v.life, 'da')], tax: { rate: v.tax, taxable: 0, gap: 'dtl' } }),
        why: (v, c) => ({
          'is.amortization': `${$(v.intangibles)} spread over ${v.life} years is ${$(v.intangibles / v.life)} a year.`,
          'is.taxDeferred': `One year of the deferred tax liability is used up: ${pct(v.tax)} of ${$(v.intangibles / v.life)}, or ${$(-c.tax)}. That lowers tax expense.`,
          'cf.da': `The list was paid for with the company, so the whole ${$(v.intangibles / v.life)} goes back.`,
          'cf.deferredTax': `The ${$(-c.tax)} drop in tax expense saved no cash, so it comes off.`,
          'bs.intangibles': `One year of ${v.life} is used up, so the list is carried at ${$(v.intangibles / v.life)} less.`,
          'bs.dtl': `The liability shrinks along with the list, by ${$(-c.tax)} a year.`,
        }),
        say: (v, c) => `Amortization is ${$(v.intangibles)} over ${v.life} years, or ${$(v.intangibles / v.life)}. The tax return ignores it, so the tax bill does not move. In the books, part of the deferred tax liability is used up, which lowers tax expense by ${$(-c.tax)}, and net income is ${by(c.ni)}. No cash moves: I add back the amortization and take off the deferred tax. On the balance sheet, intangible assets are down ${$(v.intangibles / v.life)}, the deferred tax liability is down ${$(-c.tax)} and retained earnings are ${by(c.ni)}. Goodwill does not move.`,
        slips: (v) => [
          { line: 'bs.cash', value: (v.intangibles / v.life) * v.tax, note: 'That would be right if the tax return could deduct the amortization. Here it cannot, so no cash is saved.' },
          { line: 'is.netIncome', value: -v.intangibles / v.life, note: 'The tax bill does not move, but deferred tax does. The liability shrinks, and that lowers tax expense.' },
        ],
        still: () => ({ 'bs.goodwill': 'Public companies do not amortize goodwill. It stays unless it is written down.', 'is.taxCurrent': 'The tax return cannot deduct the list, so the bill stays the same.' }),
      },
    ],
  }),

  event({
    id: 'deal-fees', group, name: 'Pays bankers and lawyers for a deal', level: 3, skill: 'ma.ppa',
    inputs: [money('amount', 'Deal fees', 12, 4, 40, 4), TAX],
    stages: [{
      ask: (v) => `A company that is buying another pays its bankers and lawyers ${$(v.amount)} in cash. Assume the fees are not deductible. The tax rate is ${pct(v.tax)}. How do the fees show up on the three statements?`,
      entry: (v) => ({ postings: [dr('sga', v.amount), cr('cash', v.amount)], tax: { rate: v.tax, taxable: 0 } }),
      why: (v) => ({
        'is.sga': `US rules charge advice on a deal as it is received, so all ${$(v.amount)} counts now.`,
        'is.netIncome': `The fees are not deductible, so no tax is saved and net income is down the full ${$(v.amount)}.`,
      }),
      say: (v) => `The fees are an expense right away. They do not go into goodwill, because they paid for advice and the sellers got none of them. Net income is down the full ${$(v.amount)}, with no tax saving, because the fees are not deductible. They were paid in cash, so cash from operations is down ${$(v.amount)}, and on the balance sheet cash and retained earnings are both down ${$(v.amount)}. Analysts usually add this cost back to EBITDA, because it will not come again.`,
      slips: (v) => [
        { line: 'bs.goodwill', value: v.amount, note: 'Deal fees used to go into goodwill. US rules now charge them right away.' },
        { line: 'cf.acquisitions', value: -v.amount, note: 'The fees are an expense, so they come out of operations. Only the price paid to the sellers is investing.' },
        { line: 'is.netIncome', value: -v.amount * (1 - v.tax), note: 'You took a tax saving. These fees are not deductible.' },
      ],
      still: () => ({ 'bs.goodwill': 'Fees for advice are an expense. They are not part of what was paid for the target.', 'is.taxCurrent': 'The fees are not deductible, so the bill stays the same.' }),
    }],
  }),

  event({
    id: 'bargain-purchase', group, name: 'Buys a company for less than it is worth', level: 3, skill: 'ma.ppa',
    inputs: [money('worth', 'Its assets are worth', 100, 80, 200, 20), money('saved', 'Bought for this much less', 20, 10, 40, 10)],
    stages: [{
      ask: (v) => `An owner in a hurry sells a company for ${$(v.worth - v.saved)} in cash. It runs a business with machines, trucks and other equipment worth ${$(v.worth)}, and it owes nothing. Leave tax out of it. What happens on the buyer’s three statements?`,
      entry: (v) => ({ postings: [dr('ppe', v.worth, 'acquisitions'), cr('cash', v.worth - v.saved), cr('otherIncome', v.saved, { off: 'gains', on: 'acquisitions' })] }),
      why: (v) => ({
        'is.otherIncome': `The buyer got ${$(v.worth)} of equipment for ${$(v.worth - v.saved)}, so it books a gain of ${$(v.saved)} that day.`,
        'cf.gains': `The ${$(v.saved)} gain brought in no cash, so it comes off.`,
        'cf.acquisitions': `The buyer paid ${$(v.worth - v.saved)}, whatever the equipment is worth.`,
        'bs.ppe': `The equipment goes on at the ${$(v.worth)} it is worth, even though the buyer paid less.`,
      }),
      say: (v) => `This is goodwill turned around. The buyer paid ${$(v.worth - v.saved)} for equipment worth ${$(v.worth)}. There is no such thing as negative goodwill on the balance sheet, so the ${$(v.saved)} difference goes through the income statement as a gain. No cash came with it, so I take it back out of operations, and ${$(v.worth - v.saved)} goes out under investing. On the balance sheet, cash is down ${$(v.worth - v.saved)}, PP&E is up ${$(v.worth)} and retained earnings are up ${$(v.saved)}. It is rare, and US rules make the buyer check its numbers first.`,
      slips: (v) => [
        { line: 'bs.goodwill', value: -v.saved, note: 'Goodwill cannot be negative. The buyer books the difference as a gain.' },
        { line: 'bs.ppe', value: v.worth - v.saved, note: `That is what the buyer paid. In a purchase of a company the equipment goes on at what it is worth, ${$(v.worth)}.` },
      ],
      still: () => ({ ...WITH_THE_COMPANY, 'bs.goodwill': 'The buyer paid less than everything is worth, so nothing is left over for goodwill.' }),
    }],
  }),

  event({
    id: 'earnout', group, name: 'Promises to pay more later', level: 3, skill: 'ma.structure',
    inputs: [money('cash', 'Cash paid now', 100, 80, 200, 20), money('expected', 'Later payment expected', 20, 10, 40, 10), money('equipment', 'Its equipment is worth', 70, 40, 70, 10), money('rise', 'Expected payment goes up by', 10, 5, 20, 5)],
    stages: [
      {
        name: 'The day of the deal',
        ask: (v) => `A company buys a target for ${$(v.cash)} in cash now, plus a later payment that depends on how the target does. That earnout is worth ${$(v.expected)} today. The target has equipment worth ${$(v.equipment)}, the same as on its books, and owes nothing. What happens on the buyer’s three statements on the day of the deal?`,
        entry: (v) => ({ postings: [dr('ppe', v.equipment, 'acquisitions'), dr('goodwill', v.cash + v.expected - v.equipment, 'acquisitions'), cr('accrued', v.expected, 'acquisitions'), cr('cash', v.cash)] }),
        why: (v) => ({
          'cf.acquisitions': `Only ${$(v.cash)} was paid. The earnout is still a promise.`,
          'bs.ppe': `The target’s equipment comes over at the ${$(v.equipment)} it is worth.`,
          'bs.goodwill': `The price is ${$(v.cash)} plus the ${$(v.expected)} earnout, ${$(v.cash + v.expected)} in all. Take off ${$(v.equipment)} of equipment and ${$(v.cash + v.expected - v.equipment)} is goodwill.`,
          'bs.accrued': `The buyer expects to owe the sellers another ${$(v.expected)}. Our statements keep it with accrued expenses.`,
        }),
        say: (v) => `The earnout counts as part of the price from the first day, at what it is worth: ${$(v.expected)}. So the price is ${$(v.cash + v.expected)}, and after ${$(v.equipment)} of equipment, goodwill is ${$(v.cash + v.expected - v.equipment)}. On the cash flow statement only the ${$(v.cash)} paid today shows, under investing. On the balance sheet, cash is down ${$(v.cash)}, and the promise to pay goes on as a liability of ${$(v.expected)}. Both sides grow by ${$(v.expected)}. The income statement does not move.`,
        slips: (v) => [
          { line: 'bs.goodwill', value: v.cash - v.equipment, note: `You left out the earnout. It is part of the price from day one, at ${$(v.expected)}.` },
          { line: 'cf.acquisitions', value: -(v.cash + v.expected), note: `The earnout has not been paid. Only ${$(v.cash)} of cash went out.` },
        ],
        still: () => ({ ...WITH_THE_COMPANY, 'cf.accrued': 'This promise came from buying a company, so it stays out of cash from operations.', 'is.sga': 'The earnout is part of the price. It only reaches the income statement if the estimate changes.' }),
      },
      {
        name: 'The target does well',
        ask: (v) => `A buyer put ${a($(v.expected))} earnout on its books when it bought a target. The target is doing better than planned, so the buyer now expects to pay ${$(v.expected + v.rise)}. The change is not deductible. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('sga', v.rise), cr('accrued', v.rise)] }),
        why: (v) => ({
          'is.sga': `The fair value of the earnout liability increases by ${$(v.rise)}, and changes in that fair value after the deal go through the income statement.`,
          'cf.accrued': `The extra ${$(v.rise)} has not been paid, so it goes back.`,
          'bs.accrued': `The buyer now expects to owe ${$(v.expected + v.rise)}, which is ${$(v.rise)} more than before.`,
        }),
        say: (v) => `The target doing well is good news that shows up as a cost. The buyer expects to pay ${$(v.rise)} more, and US rules send that change through the income statement, so operating costs are up and net income is down ${$(v.rise)}, with no tax saving. Nothing has been paid, so I add it back, and cash does not change. On the balance sheet, the earnout liability is up ${$(v.rise)} and retained earnings are down ${$(v.rise)}. Goodwill was set on the day of the deal and stays there.`,
        slips: (v) => [
          { line: 'bs.goodwill', value: v.rise, note: 'Goodwill is fixed on the day of the deal. A better outlook after that goes through the income statement.' },
          { line: 'is.sga', value: -v.rise, note: 'The target is doing better, but the buyer has to pay more for it. That is a cost.' },
        ],
        still: () => ({ 'bs.goodwill': 'Goodwill was set on the day of the deal. News after that goes through the income statement.', 'cf.acquisitions': 'Nothing has been paid yet.' }),
      },
    ],
  }),
];
