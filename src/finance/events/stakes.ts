/** Stakes in other companies: a few shares, enough to have a say, or enough to be in charge. */
import { $, a, by, cr, dr, event, money, pct, rate, TAX, TAXED, type EventKind } from './kit';
import { INSIDE_THE_PRICE } from './words';

const group = 'Stakes in other companies';
/** The majority owner’s share in the 80% story. */
const OURS = 0.8, THEIRS = 0.2;
const outside = (price: number): number => (price / OURS) * THEIRS;

export const STAKES: EventKind[] = [
  event({
    id: 'small-stake', group, name: 'Buys a few shares, then sells them', level: 3, skill: 'acct.tax',
    inputs: [money('price', 'Paid for the shares', 20, 10, 100, 10), money('rise', 'They go up by', 5, 5, 20, 5), TAXED],
    stages: [
      {
        name: 'Buys the shares',
        ask: (v) => `A company spends ${$(v.price)} of spare cash on a small number of shares in a listed company. What happens on its three statements?`,
        entry: (v) => ({ postings: [dr('investments', v.price, 'acquisitions'), cr('cash', v.price)] }),
        why: (v) => ({ 'cf.acquisitions': `Buying shares in another company is investing, and it took ${$(v.price)} of cash.`, 'bs.investments': `The company holds ${$(v.price)} of another company’s shares.` }),
        say: (v) => `Buying shares is not an expense, so the income statement does not move. On the cash flow statement, ${$(v.price)} goes out under investing. On the balance sheet, cash is down ${$(v.price)} and investments are up ${$(v.price)}, so total assets stay the same. The stake is small, so none of the other company’s revenue or debt shows up here. From now on the shares are carried at whatever the market says they are worth.`,
        slips: (v) => [
          { line: 'is.sga', value: v.price, note: 'The company still owns something worth what it paid, so this is an asset.' },
          { line: 'bs.commonStock', value: v.price, note: 'That line is for the company’s own shares. Shares in another company are an asset.' },
        ],
        still: () => ({ 'cf.buybacks': 'These are another company’s shares. Buybacks are for its own.', 'bs.goodwill': 'Goodwill needs control. This is only a small stake.' }),
      },
      {
        name: 'The shares go up',
        ask: (v) => `A company holds a small stake in a listed company, on its books at ${$(v.price)}. By year end the shares are worth ${$(v.price + v.rise)}. It has not sold any. Tax is due only when it sells, at ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('investments', v.rise, 'gains'), cr('otherIncome', v.rise)], tax: { rate: v.tax, taxable: 0, gap: 'dtl' } }),
        why: (v, c) => ({
          'is.otherIncome': `The shares are worth ${$(v.rise)} more. US rules count that as income even though nothing was sold.`,
          'is.taxDeferred': `Tax on the ${$(v.rise)} gain, ${$(c.tax)}, will be due when the shares are sold.`,
          'cf.gains': `Nothing was sold, so the ${$(v.rise)} gain brought in no cash and comes off.`,
          'bs.investments': `The shares are carried at the ${$(v.price + v.rise)} they are worth today.`,
          'bs.dtl': `The company will owe ${$(c.tax)} on this gain when it sells.`,
        }),
        say: (v, c) => `US rules carry small stakes at market value and send the change through net income. So there is ${a($(v.rise))} gain below EBIT. The tax on it, ${$(c.tax)}, waits until the shares are sold, so it is deferred, and net income is ${by(c.ni)}. None of this is cash: I take off the gain and add back the deferred tax, and cash does not move. On the balance sheet, investments are up ${$(v.rise)}, the deferred tax liability is up ${$(c.tax)} and retained earnings are ${by(c.ni)}.`,
        slips: (v) => [
          { line: 'is.otherIncome', value: 0, note: 'Small stakes in listed companies are carried at market value, and US rules send the change through net income.' },
          { line: 'is.taxCurrent', value: v.rise * v.tax, note: 'The tax is due when the shares are sold, so for now it is deferred.' },
        ],
        still: () => ({ 'is.taxCurrent': 'Tax is due only when the shares are sold.', 'cf.saleProceeds': 'Nothing was sold.' }),
      },
      {
        name: 'The shares are sold',
        ask: (v) => `A company paid ${$(v.price)} for some shares. They are on its books at ${$(v.price + v.rise)}, and the gain has already been counted as income. Now it sells them for ${$(v.price + v.rise)} in cash. The tax rate is ${pct(v.tax)}. What happens on the three statements?`,
        entry: (v) => ({ postings: [dr('cash', v.price + v.rise), cr('investments', v.price + v.rise, 'saleProceeds')], tax: { rate: v.tax, taxable: v.rise, gap: 'dtl' } }),
        why: (v, c) => ({
          'is.taxCurrent': `The gain is taxed now that it is real: ${pct(v.tax)} of ${$(v.rise)} is ${$(c.of('is.taxCurrent'))}.`,
          'is.taxDeferred': `The books already charged this ${$(c.of('is.taxCurrent'))} when the shares went up, so deferred tax falls by the same amount.`,
          'cf.deferredTax': `The company pays ${$(c.of('is.taxCurrent'))} of tax that net income does not show this year, so it comes off.`,
          'bs.investments': `The shares are gone, so the ${$(v.price + v.rise)} they were carried at comes off.`,
          'bs.dtl': `The ${$(c.of('is.taxCurrent'))} of tax that was waiting for the sale is paid.`,
        }),
        say: (v, c) => `The shares were already on the books at ${$(v.price + v.rise)}, so selling them for that makes no new gain. What changes is the tax. ${$(c.of('is.taxCurrent'))} is due now, and the same amount of deferred tax goes away, so tax expense adds up to zero and net income does not move. On the cash flow statement, ${$(v.price + v.rise)} comes in under investing and the tax goes out under operations, so cash is ${by(c.cash)}. On the balance sheet, the shares and the deferred tax liability are both gone.`,
        slips: (v) => [
          { line: 'is.otherIncome', value: v.rise, note: 'The gain was counted when the shares went up. Selling at the same value adds nothing.' },
          { line: 'bs.cash', value: v.price + v.rise, note: `Tax on the gain is due now, so ${$(v.rise * v.tax)} of the cash goes out again.` },
        ],
        still: () => ({ 'is.otherIncome': 'The gain was counted when the shares went up.', 'cf.gains': 'There is no new gain, so there is nothing to take out.' }),
      },
    ],
  }),

  event({
    id: 'equity-method', group, name: 'Owns a stake big enough to have a say', level: 3, skill: 'ev.other',
    inputs: [money('price', 'Paid for the stake', 60, 30, 150, 10), rate('share', 'Share of the company', 0.3, 0.2, 0.45, 0.05), money('income', 'Its profit this year', 40, 20, 100, 10), money('dividend', 'Its dividend', 10, 5, 20, 5)],
    stages: [
      {
        name: 'Buys the stake',
        ask: (v) => `A company buys ${pct(v.share)} of another for ${$(v.price)} in cash. That gives it a say in how the company is run, and no more than that. What happens on its three statements?`,
        entry: (v) => ({ postings: [dr('investments', v.price, 'acquisitions'), cr('cash', v.price)] }),
        why: (v) => ({ 'cf.acquisitions': `Buying the stake took ${$(v.price)} of cash, and it is investing.`, 'bs.investments': `The stake goes on one line, at the ${$(v.price)} it cost.` }),
        say: (v) => `The income statement does not move. On the cash flow statement, ${$(v.price)} goes out under investing. On the balance sheet, cash is down ${$(v.price)} and investments are up ${$(v.price)}. With ${pct(v.share)} the buyer has influence but no control, so it uses the equity method. The whole stake sits on that one line. It does not add the other company’s revenue, its EBITDA or its debt to its own.`,
        slips: (v) => [
          { line: 'bs.goodwill', value: v.price, note: 'Goodwill shows up on its own line only when a company is controlled and added in line by line.' },
          { line: 'is.revenue', value: v.price, note: 'Buying a stake brings in no revenue, and the other company’s sales stay on its own statements.' },
        ],
        still: () => ({ 'bs.goodwill': 'The buyer does not control the company, so the whole stake sits on one line.', 'is.otherIncome': 'The stake has only just been bought, so it has not earned anything yet.' }),
      },
      {
        name: 'The other company makes a profit',
        ask: (v) => `A company owns ${pct(v.share)} of another and uses the equity method. This year the other company makes ${$(v.income)} of net income and pays no dividend. Leave tax out of it. What happens on the owner’s three statements?`,
        entry: (v) => ({ postings: [dr('investments', v.share * v.income, 'gains'), cr('otherIncome', v.share * v.income)] }),
        why: (v) => ({
          'is.otherIncome': `The owner counts its share of the profit: ${pct(v.share)} of ${$(v.income)} is ${$(v.share * v.income)}. Our statements keep it with other income. The SEC’s standard layout gives it a line of its own, below income tax.`,
          'cf.gains': `The owner got no cash from it, so the ${$(v.share * v.income)} comes off.`,
          'bs.investments': `The other company kept its profit, so the stake is carried at ${$(v.share * v.income)} more.`,
        }),
        say: (v) => `The owner counts its share of the profit, ${pct(v.share)} of ${$(v.income)}, or ${$(v.share * v.income)}. It goes on one line below EBIT, so EBITDA does not move. No cash came with it, so on the cash flow statement I take it back off, and cash does not change. On the balance sheet, investments and retained earnings are both up ${$(v.share * v.income)}. Since EBITDA leaves this company out, I take the stake out of enterprise value before I use a multiple.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.share * v.income, note: 'It is a share of somebody else’s profit, so it goes on one line below EBIT.' },
          { line: 'bs.cash', value: v.share * v.income, note: 'Profit at the other company is not cash here. Only a dividend would bring cash in.' },
          { line: 'is.otherIncome', value: v.income, note: `The owner has ${pct(v.share)} of the company, so it counts ${pct(v.share)} of the profit.` },
        ],
        still: () => ({ 'is.revenue': 'The other company’s sales stay on its own statements.', 'is.ebitda': 'The owner’s share of the profit goes below EBIT.' }),
      },
      {
        name: 'It pays a dividend',
        ask: (v) => `A company owns ${pct(v.share)} of another and uses the equity method. The other company pays out ${$(v.dividend)} in dividends from this year’s profit. What happens on the owner’s three statements?`,
        entry: (v) => ({ postings: [dr('cash', v.share * v.dividend), cr('investments', v.share * v.dividend, 'gains')] }),
        why: (v) => ({
          'cf.gains': `The owner’s share of the dividend is ${$(v.share * v.dividend)} of cash. It is not in net income, so it is added here.`,
          'bs.investments': `The other company handed out ${$(v.dividend)}, so the stake is carried at ${$(v.share * v.dividend)} less.`,
        }),
        say: (v) => `The owner gets ${pct(v.share)} of ${$(v.dividend)}, or ${$(v.share * v.dividend)}, in cash. It is not income, because its share of the profit was already counted when the profit was made. Counting the dividend too would count it twice. On the cash flow statement it comes in under operations, since it is paid out of profit. On the balance sheet, cash is up ${$(v.share * v.dividend)} and the investment is down ${$(v.share * v.dividend)}. Part of the stake has turned into cash.`,
        slips: (v) => [
          { line: 'is.otherIncome', value: v.share * v.dividend, note: 'The profit behind this dividend was already counted. Under the equity method a dividend is not income.' },
          { line: 'bs.cash', value: v.dividend, note: `The owner has ${pct(v.share)} of the company, so it gets ${pct(v.share)} of the dividend.` },
        ],
        still: () => ({ 'is.otherIncome': 'The owner already counted its share of the profit. The dividend is that profit turning into cash.', 'cf.dividends': 'That line is for dividends the company pays. This one it receives.' }),
      },
    ],
  }),

  event({
    id: 'buys-80-percent', group, name: 'Buys 80% of a company', level: 3, skill: 'ev.other',
    inputs: [money('price', 'Paid for 80%', 80, 80, 200, 20), money('assets', 'Its equipment is worth', 70, 40, 70, 10), money('revenue', 'Its revenue', 60, 60, 120, 20), money('costs', 'Its running costs', 40, 20, 40, 10), TAX],
    stages: [
      {
        name: 'The day of the deal',
        ask: (v) => `A company buys ${pct(OURS)} of a target for ${$(v.price)} in cash. The target’s only asset is equipment worth ${$(v.assets)}, the same as on its books, and it owes nothing. Assume the other ${pct(THEIRS)} is worth the same per share. What goes on the buyer’s statements that day?`,
        entry: (v) => ({
          postings: [
            dr('ppe', v.assets, 'acquisitions'), dr('goodwill', v.price + outside(v.price) - v.assets, 'acquisitions'),
            cr('nci', outside(v.price), 'acquisitions'), cr('cash', v.price),
          ],
        }),
        why: (v) => ({
          'cf.acquisitions': `The buyer paid ${$(v.price)} for its ${pct(OURS)}. Nothing was paid for the rest.`,
          'bs.ppe': `The buyer controls all of the equipment, so all ${$(v.assets)} goes on.`,
          'bs.goodwill': `If ${pct(OURS)} costs ${$(v.price)}, the whole target is worth ${$(v.price + outside(v.price))}. Take off ${$(v.assets)} of equipment and ${$(v.price + outside(v.price) - v.assets)} is goodwill.`,
          'bs.nci': `Other owners still have ${pct(THEIRS)} of the target, and that is worth ${$(outside(v.price))}.`,
        }),
        say: (v) => `The buyer is in charge, so it puts the whole target on its books, even the part it does not own. If ${pct(OURS)} costs ${$(v.price)}, the whole is worth ${$(v.price + outside(v.price))}. Equipment is ${$(v.assets)} of that and goodwill is the other ${$(v.price + outside(v.price) - v.assets)}. The ${pct(THEIRS)} it does not own, worth ${$(outside(v.price))}, goes in equity as noncontrolling interest. Cash is down ${$(v.price)}, so both sides grow by ${$(outside(v.price))}. The income statement does not move.`,
        slips: (v) => [
          { line: 'bs.ppe', value: v.assets * OURS, note: 'A buyer in control puts all of the assets on its books, and shows the part it does not own as noncontrolling interest.' },
          { line: 'bs.goodwill', value: v.price - v.assets, note: `You left out the ${pct(THEIRS)} it did not buy. Goodwill is worked out on the whole target, worth ${$(v.price + outside(v.price))}.` },
          { line: 'bs.investments', value: v.price, note: 'That is how a smaller stake works. With control, the target goes on line by line.' },
        ],
        still: () => ({ 'cf.capex': INSIDE_THE_PRICE, 'bs.investments': 'With control, the target goes on line by line. One line for the whole stake is for owners without control.', 'bs.commonStock': 'The buyer paid cash and gave out no shares of its own.' }),
      },
      {
        name: 'The first year',
        ask: (v) => `A company owns ${pct(OURS)} of a subsidiary and other people own the rest. This year the subsidiary had ${$(v.revenue)} of revenue and ${$(v.costs)} of running costs, all in cash. The tax rate is ${pct(v.tax)}. What does the subsidiary add to the parent’s three statements?`,
        entry: (v) => ({ postings: [dr('cash', v.revenue), cr('revenue', v.revenue), dr('sga', v.costs), cr('cash', v.costs)], tax: v.tax, outside: THEIRS }),
        why: (v, c) => ({
          'is.revenue': `The parent controls the subsidiary, so all ${$(v.revenue)} of its revenue counts, the other owners’ part included.`,
          'is.sga': `All ${$(v.costs)} of the subsidiary’s running costs count too.`,
          'is.toNci': `Other owners have ${pct(THEIRS)} of the subsidiary, so ${pct(THEIRS)} of its ${$(c.ni)} profit is theirs.`,
          'bs.retained': `Only the common shareholders’ part of the profit, ${$(c.of('is.toCommon'))}, ends up here.`,
          'bs.nci': `The other owners’ ${$(c.of('is.toNci'))} of profit stays in the subsidiary, so their part of equity grows.`,
        }),
        say: (v, c) => `The parent counts all of the subsidiary: ${$(v.revenue)} of revenue, ${$(v.costs)} of costs, and ${$(c.ni)} of net income. Then it takes out the part that belongs to the other owners, ${pct(THEIRS)} or ${$(c.of('is.toNci'))}, which leaves ${$(c.of('is.toCommon'))} for its own shareholders. All of the cash counts, so cash is ${by(c.cash)}. On the balance sheet, retained earnings are up ${$(c.of('bs.retained'))} and noncontrolling interest is up ${$(c.of('bs.nci'))}. EBITDA includes all of the subsidiary, so I add noncontrolling interest to enterprise value.`,
        slips: (v) => [
          { line: 'is.revenue', value: v.revenue * OURS, note: 'With control the parent counts all of the revenue, and takes the other owners’ part out at the bottom.' },
          { line: 'bs.retained', value: (v.revenue - v.costs) * (1 - v.tax), note: `${pct(THEIRS)} of the profit belongs to the other owners. It goes to noncontrolling interest.` },
        ],
        still: () => ({ 'is.cogs': 'The question calls all of its costs running costs, so they are in SG&A.', 'cf.dividends': 'The subsidiary kept its profit, so nothing was paid to the other owners.', 'is.otherIncome': 'A share of another company’s profit goes there only when the owner has no control. This subsidiary is added in line by line.' }),
      },
    ],
  }),
];
