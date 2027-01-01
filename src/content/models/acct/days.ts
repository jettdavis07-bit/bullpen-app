/** Working capital from days: what customers owe, what is on the shelves, what suppliers are owed, and what growth does to cash. */
import { say } from '~/core/fmt';
import type { ModelTask } from '~/core/model';
import type { Rng } from '~/core/rng';
import { buildBook, every, row, section, sheet, type Written } from '~/sheet/engine';
import { lab, reading } from '../kit';

export interface Supplier { revenue: number; before: number; growth: readonly number[]; grossMargin: number; dso: readonly [number, number, number]; dio: readonly [number, number, number]; dpo: readonly [number, number, number] }
/** Days come in threes: two years ago, last year, and what we assume from here on. */
export function draw(rng: Rng): Supplier {
  const revenue = rng.step(400, 800, 20), g = rng.step(0.08, 0.14, 0.01), dso = rng.int(38, 46), dio = rng.int(58, 72), dpo = rng.int(34, 44), later = rng.int(2, 4);
  return {
    revenue, before: Math.round(revenue / (1 + rng.step(0.05, 0.09, 0.01))), growth: [g, g - 0.01, g - 0.02], grossMargin: rng.step(0.28, 0.36, 0.01),
    dso: [dso, dso + later, dso + later], dio: [dio, dio + rng.int(1, 3), dio + 2], dpo: [dpo, dpo + 1, dpo + 1],
  };
}

export function build(s: Supplier): Written {
  const sales = [s.before, s.revenue], cost = sales.map((r, i) => Math.round(r * (1 - s.grossMargin + (i ? 0 : 0.004)) * 10) / 10), at = (base: readonly number[], days: readonly number[]) => base.map((x, i) => Math.round(((x * days[i]) / 365) * 10) / 10);
  return buildBook({
    years: { past: [2025, 2026], ahead: [2027, 2028, 2029] },
    sheets: [sheet('Model', [
      section('What we assume'),
      row('growth', 'Revenue growth', s.growth, { style: 'percent', past: '=revenue/prev(revenue)-1' }),
      row('gross_margin', 'Gross margin', every(3, s.grossMargin), { style: 'percent', past: '=1-cogs/revenue' }),
      row('dso', 'Days of sales in receivables', every(3, s.dso[2]), { style: 'days', past: '=receivables/revenue*365' }),
      row('dio', 'Days of cost of goods in inventory', every(3, s.dio[2]), { style: 'days', past: '=inventory/cogs*365' }),
      row('dpo', 'Days of cost of goods in payables', every(3, s.dpo[2]), { style: 'days', past: '=payables/cogs*365' }),
      section('Income statement'),
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: sales }),
      row('cogs', 'Cost of goods sold', '=revenue*(1-gross_margin)', { past: cost }),
      section('Balance sheet'),
      row('receivables', 'Accounts receivable', '=revenue*dso/365', { past: at(sales, s.dso) }),
      row('inventory', 'Inventory', '=cogs*dio/365', { past: at(cost, s.dio) }),
      row('payables', 'Accounts payable', '=cogs*dpo/365', { past: at(cost, s.dpo) }),
      row('nwc', 'Net working capital', '=receivables+inventory-payables', 'total'),
      section('What it does to cash'),
      row('effect', 'Cash from working capital, a minus when it is used', '=prev(nwc)-nwc'),
      row('cycle', 'Days from paying suppliers to being paid', '=dso+dio-dpo', 'days'),
      row('share', 'Net working capital, share of revenue', '=nwc/revenue', 'percent'),
    ], { title: 'Quarry Lane Supply: working capital' })],
  });
}

export const models: ModelTask[] = [{
  id: 'acct.days', kind: 'lab', title: 'Working capital from days', blurb: 'Turn days of sales and days of cost into balances, and see how much cash growth takes.',
  skills: ['acct.wc', 'acct.cf'], level: 1, minutes: 12, from: 'dana',
  note: 'Quarry Lane sells pumps and fittings to contractors, and it is growing. The owner keeps saying the business makes money and never has any. I think the answer is in working capital.\n\nTwo years of history are filled in. Work out how many days each balance stood for, then use my days for the next three years to get the balances back. The last part shows what that does to cash. Where a row is the same across, type the first cell and fill right with Ctrl+R (on a phone, drag the round handle to the end, then open the menu and tap Copy right from the first column).',
  make(rng) {
    const w = build(draw(rng)), { n, $, pct } = reading(w), days = (key: string, y: number): string => String(Math.round(n(key, y))), used = -(n('effect', 2027) + n('effect', 2028) + n('effect', 2029)), slower = Math.round(n('dso', 2026)) - Math.round(n('dso', 2025));
    return lab(w, [
      {
        say: 'Start with history. How many days of sales were customers sitting on at the end of each year, with 365 days to a year? Do the same for inventory and payables, but against cost of goods sold, because goods are bought and stored at cost.',
        fill: [['dso', 2025], ['dso', 2026], ['dio', 2025], ['dio', 2026], ['dpo', 2025], ['dpo', 2026]],
        hints: ['Divide the balance by a year of sales and you have it as a share of a year. A year has 365 days.', 'Receivables go over revenue. Inventory and payables go over cost of goods sold. Each one is then multiplied by 365.'],
        after: `Customers took ${days('dso', 2025)} days to pay in 2025 and ${days('dso', 2026)} in 2026. ${slower > 0 ? `${['No', 'One', 'Two', 'Three', 'Four', 'Five'][slower]} days slower sounds small. On ${$('revenue', 2026)} of sales it is ${say((slower * n('revenue', 2026)) / 365, 'usdm')} that has not arrived.` : ''}`,
      },
      {
        say: 'Now go the other way for 2027 to 2029. The days are given, and the balances follow from them. Nine cells, but only three formulas: write each one for 2027 and fill it right.',
        fill: [['receivables', 2027], ['receivables', 2028], ['receivables', 2029], ['inventory', 2027], ['inventory', 2028], ['inventory', 2029], ['payables', 2027], ['payables', 2028], ['payables', 2029]],
        hints: ['It is the last formula turned around. One day of sales is revenue over 365.', 'Receivables are revenue times days over 365. Use cost of goods sold for the other two.'],
        after: `Receivables go from ${$('receivables', 2026)} to ${$('receivables', 2029)} with nobody paying any slower. The company got bigger, and so did what it is owed.`,
      },
      {
        say: 'Add it up. Net working capital is what the business has tied up: receivables and inventory, less what suppliers are carrying. Then take the change from year to year, with a minus when it uses cash.',
        fill: ['nwc', 'effect'],
        hints: ['Suppliers lend to the company, so payables come off.', 'When net working capital goes up, cash goes down. So the cash effect is last year’s number less this year’s. There is none for 2025, because we do not have 2024.'],
        after: `Working capital took ${say(-n('effect', 2026), 'usdm')} out of the bank account in 2026, and that is money the owner cannot find. Growth takes ${say(used, 'usdm')} more over the next three years.`,
      },
      {
        say: 'Last, two numbers to talk about. How many days pass between paying for goods and being paid for them? And how much working capital does a dollar of sales need?',
        fill: ['cycle', 'share'],
        hints: ['Goods sit on the shelf, then the customer takes time to pay. The supplier’s days pay for the first part of that wait.', 'The days are the first two added together, less the third. The share is net working capital over revenue.'],
        after: `Quarry Lane waits ${days('cycle', 2029)} days for its money, and every extra dollar of sales ties up about ${Math.round(n('share', 2029) * 100)} cents.`,
      },
    ], `Growing sales from ${$('revenue', 2026)} to ${$('revenue', 2029)} takes ${say(used, 'usdm')} of cash for working capital, which stays near ${pct('share', 2029, 0)} of revenue.`);
  },
  say: 'I forecast working capital from days. Receivables are revenue times days outstanding over 365, and inventory and payables run on cost of goods sold. The balances grow with the business, so most growing companies use cash even when customers pay no slower than before. If the days go up too, I would ask why: customers may be in trouble, or the company may be buying growth with easier terms. A buyer cares because this is cash they have to put in.',
}];
