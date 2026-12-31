/** The balance sheet: where things sit, why the two sides match, and finding what is missing or wrong. */
import { $, a, companyName, drill, fact, facts, list, n, options, pct, ps, solution, step, sum, trap, x, type Block, type Drill, type Rng, type Step } from '~/drills/kit';
import { totalBs, totalCf } from '~/finance/statements';
import type { BalanceSheet, CashFlow, Year } from '~/finance/types';
import { ask, blank, deal, draw, low, maker, whole, type Card } from './_kit';
import { statement, tiedYear, type Happened } from './_year';

// ------------------------------------------------------------------------------------------------ where things sit

const PLACES: Card[] = [
  ['Cash in the bank', 'ca', 'Cash, the first line on the page.'],
  ['What customers owe for goods already delivered', 'ca', 'Accounts receivable. Customers usually pay within a few months.'],
  ['Goods in the warehouse', 'ca', 'Inventory. The company expects to sell it within the year.'],
  ['Insurance paid for the next nine months', 'ca', 'A prepaid expense. The cover is still to come, so it is an asset until it is used.'],
  ['Treasury bills that come due in two months', 'ca', 'As good as cash, so they are counted with it.'],
  ['A factory', 'la', 'PP&E. The company will use it for many years.'],
  ['Delivery trucks', 'la', 'PP&E. They are there to be used, and they last for years.'],
  ['Goodwill from buying a rival', 'la', 'What it paid above the value of everything it could name. It stays until it is written down.'],
  ['A patent bought from an inventor', 'la', 'An intangible asset. It is amortized over the years it has left.'],
  ['A 30% stake in a supplier', 'la', 'An investment it means to keep.'],
  ['The right to use an office for the next eight years', 'la', 'A right-of-use asset, which is what a lease puts on this side.'],
  ['A supplier’s bill due in 60 days', 'cl', 'Accounts payable.'],
  ['Wages earned in December and paid in January', 'cl', 'An accrued expense. The work is done, so the money is owed.'],
  ['Money customers have paid for software they will use over the next year', 'cl', 'Deferred revenue. The company owes them the software.'],
  ['The part of a ten-year loan that falls due in the next twelve months', 'cl', 'Only the part due within a year is current. The rest of the loan sits lower down.'],
  ['Income tax for the last quarter, due next month', 'cl', 'Taxes payable.'],
  ['A bond that comes due in seven years, when the company has to pay it back', 'll', 'Long-term debt. Nothing on it is due within a year.'],
  ['What is owed on an office lease after the next twelve months', 'll', 'The long-term part of the lease liability.'],
  ['Tax put off for years by depreciating faster on the tax return', 'll', 'A deferred tax liability. The bill comes later.'],
  ['Pensions promised to workers who are years from retiring', 'll', 'A debt to its own staff that falls due over decades. The balance sheet shows the part that the pension fund does not cover.'],
  ['What shareholders paid when the company sold them shares', 'eq', 'Common stock and paid-in capital.'],
  ['Every profit since the start that was never paid out', 'eq', 'Retained earnings.'],
  ['Preferred stock with no date for paying it back', 'eq', 'It never has to be repaid, so it is equity. It ranks ahead of the common shares.'],
  ['The part of a subsidiary that outside owners hold', 'eq', 'Noncontrolling interest, a line of its own inside equity.'],
];
const PLACES_EASY = new Set([0, 1, 2, 5, 6, 8, 11, 12, 15, 16, 20, 21]);
const SIDE: Record<string, string> = { ca: 'asset', la: 'asset', cl: 'liability', ll: 'liability', eq: 'equity' };

/** The ones people get wrong. */
const ODD: Card[] = [
  ['All the depreciation taken so far on the equipment', 'asset', 'A minus number next to PP&E, on the asset side. It brings the cost down to what is left.'],
  ['Land bought in 1962 for $1m and now worth $40m', 'asset', 'An asset, still carried at the $1m it cost. US rules do not mark land up.'],
  ['Past losses that will cut its future tax bills', 'asset', 'A deferred tax asset. It will save tax later.'],
  ['A deposit paid to a builder for a plant that is not finished', 'asset', 'The money is gone and the plant is owed, so it is an asset.'],
  ['A trade show it has paid for, held next spring', 'asset', 'A prepaid expense. It is an asset until the show is held.'],
  ['The right to use a warehouse under a ten-year lease', 'asset', 'The right-of-use asset. The rent still to be paid sits across from it, as a liability.'],
  ['Ticket money for concerts next summer', 'liability', 'Deferred revenue. It owes the fans a show, or their money back.'],
  ['Gift cards that nobody has used yet', 'liability', 'The store has the cash and still owes the goods.'],
  ['A dividend the board has declared and will pay next month', 'liability', 'It is owed from the day the board declares it.'],
  ['A lawsuit it expects to lose, for an amount its lawyers can estimate', 'liability', 'A loss that is likely and can be estimated is booked now, before any payment.'],
  ['Rent still to be paid on a ten-year office lease', 'liability', 'A lease liability, at today’s value of the payments left.'],
  ['The deposit tenants get back when they move out', 'liability', 'The landlord holds the cash and has to give it back.'],
  ['Shares it has bought back and kept', 'equity', 'Treasury stock: a minus number inside equity. A company cannot own a piece of itself as an asset.'],
  ['All the losses since the company began', 'equity', 'Retained earnings below zero, called an accumulated deficit. It takes equity down.'],
  ['The part of a subsidiary that outside owners hold', 'equity', 'Noncontrolling interest, a line of its own inside equity.'],
  ['The gain so far from turning a foreign subsidiary into dollars', 'equity', 'It skips net income and goes straight into equity, in accumulated other comprehensive income.'],
  ['A brand it built itself over fifty years', 'off', 'Only a brand it bought from someone else goes on. Its own spending on the brand was an expense at the time.'],
  ['A $100m credit line it has not drawn on', 'off', 'Nothing has been borrowed, so nothing is owed. The notes mention it.'],
  ['A signed order for goods it will ship next year', 'off', 'Nobody has delivered or paid anything yet.'],
  ['A promise to buy steel every month next year', 'off', 'Each delivery is booked when it arrives. Until then the notes mention it.'],
  ['A lawsuit it expects to win', 'off', 'A loss is only booked when it is likely. The notes may mention this one.'],
  ['The rise in its share price this year', 'off', 'That is the shareholders’ gain. The company’s own books do not follow the share price.'],
  ['Next year’s salaries', 'off', 'Nobody has done the work yet, so nothing is owed.'],
  ['A team of engineers that every rival wants', 'off', 'People can leave. The company does not own them, so they are not an asset on this page.'],
];

const $r = (low: number, high: number, by = 1) => (r: Rng): string => $(r.step(low, high, by));
const m = $r(4, 40, 2);
/** One thing happens: which side of the page moves? */
const MOVES: Card[] = [
  [(r) => `Borrows ${m(r)} from its bank`, 'up', 'Cash is up, and so is debt.'],
  [(r) => `Sells ${m(r)} of new shares`, 'up', 'Cash is up, and so is common stock.'],
  [(r) => `Buys ${m(r)} of goods and will pay for them next month`, 'up', 'Inventory is up, and so are payables.'],
  [(r) => `Is paid ${m(r)} now for a service it will give next year`, 'up', 'Cash is up, and so is deferred revenue.'],
  [(r) => `Finishes ${m(r)} of consulting work and sends the bill`, 'up', 'Receivables are up. The revenue lifts profit, so retained earnings are up too.'],
  ['Moves into an office on a new ten-year lease', 'up', 'The right to use the office is an asset, and the rent to come is a liability. Both appear on the day the lease starts, which can be long after it is signed.'],
  [(r) => `Pays a supplier’s bill of ${m(r)}`, 'down', 'Cash is down, and so are payables.'],
  [(r) => `Pays back ${m(r)} of a loan`, 'down', 'Cash is down, and so is debt.'],
  [(r) => `Pays a dividend of ${m(r)}`, 'down', 'Cash is down, and so are retained earnings.'],
  [(r) => `Buys back ${m(r)} of its own shares`, 'down', 'Cash is down, and so is equity.'],
  [(r) => `Records ${m(r)} of depreciation`, 'down', 'PP&E is down. The cost lowers profit, so retained earnings are down too.'],
  [(r) => `Throws out ${m(r)} of goods nobody will buy`, 'down', 'Inventory is down. The write-down lowers profit, so retained earnings are down too.'],
  [(r) => `Pays ${m(r)} of wages for this week’s work`, 'down', 'Cash is down. The cost lowers profit, so retained earnings are down too.'],
  [(r) => `Collects ${m(r)} that a customer owed`, 'assets', 'Receivables turn into cash. The other side does not move.'],
  [(r) => `Buys a machine for ${m(r)} in cash`, 'assets', 'Cash turns into PP&E.'],
  [(r) => `Pays ${m(r)} for next year’s insurance`, 'assets', 'Cash turns into a prepaid expense.'],
  [(r) => `Sells a plot of land for the ${m(r)} it once paid`, 'assets', 'Land turns into cash. It sold for what the books said, so there is no gain.'],
  [(r) => `Moves ${m(r)} from its bank account into Treasury bills`, 'assets', 'One kind of asset turns into another.'],
  [(r) => `Pays a builder a deposit of ${m(r)} for a plant that is not finished`, 'assets', 'Cash turns into an asset that is still being built.'],
  [(r) => `Pays off ${a(m(r))} loan with a new loan of the same size`, 'claims', 'One debt takes the place of another.'],
  [(r) => `Gives lenders shares in place of the ${m(r)} it owed them`, 'claims', 'Debt turns into equity.'],
  [(r) => `Declares a dividend of ${m(r)}, to be paid next month`, 'claims', 'Retained earnings are down, and a liability to the shareholders is up. No cash has moved yet.'],
  [(r) => `Books ${m(r)} of wages it will pay next week`, 'claims', 'Accrued expenses are up. The cost lowers profit, so retained earnings are down by the same amount.'],
  [(r) => `Gives ${m(r)} of software service that was paid for last year`, 'claims', 'Deferred revenue is down. The revenue lifts profit, so retained earnings are up by the same amount.'],
  [(r) => `Pays its managers ${m(r)} in new shares`, 'claims', 'Paid-in capital is up. The cost lowers profit, so retained earnings are down by the same amount.'],
  [(r) => `Gets ${a(m(r))} power bill for this month and has not paid it`, 'claims', 'Payables are up. The cost lowers profit, so retained earnings are down by the same amount.'],
];
const MOVES_EASY = new Set([0, 1, 2, 3, 6, 7, 8, 9, 13, 14, 15, 17, 19, 20, 21]);

// ------------------------------------------------------------------------------------------------ a balance sheet to read

type Row = [id: string, label: string, value: number];
interface Sheet { ca: Row[]; la: Row[]; cl: Row[]; ll: Row[]; eq: Row[]; assets: number }
const LABELS: Record<string, string> = { cash: 'Cash', receivables: 'Accounts receivable', inventory: 'Inventory', ppe: 'PP&E', intangibles: 'Intangible assets', goodwill: 'Goodwill', payables: 'Accounts payable', accrued: 'Accrued expenses', debt: 'Debt', dtl: 'Deferred tax liability', common: 'Common stock', retained: 'Retained earnings' };
const total = (rows: Row[]): number => sum(rows.map(([, , v]) => v));

function makeSheet(rng: Rng, small: boolean, ok: (s: Sheet) => boolean = () => true): Sheet {
  const row = (id: string, v: number): Row => [id, LABELS[id], v];
  return draw(rng, (r) => {
    const v = (low: number, high: number, by: number) => r.step(low, high, by);
    const ca = [row('cash', v(10, 90, 5)), row('receivables', v(20, 120, 5)), row('inventory', v(20, 120, 5))], la = [row('ppe', v(100, 400, 10)), ...(small ? [] : [row('intangibles', v(20, 80, 5)), row('goodwill', v(40, 160, 10))])];
    const cl = [row('payables', v(20, 90, 5)), ...(small ? [] : [row('accrued', v(10, 50, 5))])], ll = [row('debt', v(80, 300, 10)), ...(small ? [] : [row('dtl', v(10, 30, 5))])], common = v(40, 160, 10);
    const assets = total(ca) + total(la), retained = assets - total(cl) - total(ll) - common;
    return { ca, la, cl, ll, eq: [row('common', common), row('retained', retained)], assets };
  }, (s) => s.eq[1][2] >= 30 && s.eq[1][2] <= 260 && ok(s));
}
const at = (s: Sheet, id: string): number => [...s.ca, ...s.la, ...s.cl, ...s.ll, ...s.eq].find(([i]) => i === id)?.[2] ?? 0;
function sheetTable(s: Sheet, title: string, o: { hide?: string; split?: boolean } = {}): Block {
  const rows: (string | number)[][] = [], totals: number[] = [], line = ([id, label, v]: Row) => rows.push([label, id === o.hide ? '?' : v]), sub = (label: string, v: number) => { totals.push(rows.length); rows.push([label, v]); };
  s.ca.forEach(line); if (o.split) sub('Current assets', total(s.ca));
  s.la.forEach(line); if (!o.hide) sub('Total assets', s.assets);
  s.cl.forEach(line); if (o.split) sub('Current liabilities', total(s.cl));
  s.ll.forEach(line); s.eq.forEach(line); if (!o.hide) sub('Liabilities and equity', s.assets);
  return { type: 'table', title, head: ['$ in millions', 'Today'], rows, totals, decimals: 0 };
}

// ------------------------------------------------------------------------------------------------ what is wrong with it

/** A mistake in a model: what the page says went wrong, how many times over it counts, and whether assets come out above the other side (1) or below it (-1). */
interface Slip { id: string; says: (amount: string) => string; on: string; claim?: true; way: 1 | -1; times: 1 | 2 }
export const SLIPS: Slip[] = [
  { id: 'receivables-added', says: (a) => `Receivables rose ${a}, and the cash flow statement added it`, on: 'cash', way: 1, times: 2 },
  { id: 'receivables-left-out', says: (a) => `Receivables rose ${a}, and the cash flow statement left it out`, on: 'cash', way: 1, times: 1 },
  { id: 'inventory-added', says: (a) => `Inventory rose ${a}, and the cash flow statement added it`, on: 'cash', way: 1, times: 2 },
  { id: 'payables-taken-off', says: (a) => `Payables rose ${a}, and the cash flow statement took it off`, on: 'cash', way: -1, times: 2 },
  { id: 'payables-left-out', says: (a) => `Payables rose ${a}, and the cash flow statement left it out`, on: 'cash', way: -1, times: 1 },
  { id: 'depreciation-ppe', says: (a) => `Depreciation of ${a} never came off PP&E`, on: 'PP&E', way: 1, times: 1 },
  { id: 'depreciation-cash', says: (a) => `Depreciation of ${a} was never added back on the cash flow statement`, on: 'cash', way: -1, times: 1 },
  { id: 'capex-ppe', says: (a) => `New equipment of ${a} never reached PP&E`, on: 'PP&E', way: -1, times: 1 },
  { id: 'capex-added', says: (a) => `New equipment of ${a} was added on the cash flow statement`, on: 'cash', way: 1, times: 2 },
  { id: 'dividend-retained', says: (a) => `A dividend of ${a} never came off retained earnings`, on: 'retained earnings', claim: true, way: -1, times: 1 },
  { id: 'dividend-cash', says: (a) => `A dividend of ${a} was left off the cash flow statement`, on: 'cash', way: 1, times: 1 },
  { id: 'loan-debt', says: (a) => `A new loan of ${a} never reached the debt line`, on: 'debt', claim: true, way: 1, times: 1 },
  { id: 'loan-taken-off', says: (a) => `A new loan of ${a} was taken off on the cash flow statement`, on: 'cash', way: -1, times: 2 },
  { id: 'repaid-debt', says: (a) => `A loan repayment of ${a} never came off debt`, on: 'debt', claim: true, way: -1, times: 1 },
  { id: 'repaid-added', says: (a) => `A loan repayment of ${a} was added on the cash flow statement`, on: 'cash', way: 1, times: 2 },
  { id: 'stock-pay-equity', says: (a) => `Stock pay of ${a} was added back to cash and never went into equity`, on: 'equity', claim: true, way: 1, times: 1 },
  { id: 'shares-equity', says: (a) => `New shares sold for ${a} never reached common stock`, on: 'common stock', claim: true, way: 1, times: 1 },
];
/** "Cash would be $20m too high, so assets would come out $20m above the other side." */
const effect = (s: Slip, amount: number): string => {
  const by = $(amount * s.times), high = s.claim ? s.way < 0 : s.way > 0, On = s.on[0].toUpperCase() + s.on.slice(1);
  return `${On} would be ${by} too ${high ? 'high' : 'low'}${s.times === 2 ? ', twice the amount, because it went the wrong way' : ''}. Assets would come out ${by} ${s.way > 0 ? 'above' : 'below'} the other side.`;
};

/** The same, planted in a set of statements. `right` says how the line reads when nothing is wrong with it. */
interface Planted { id: string; label: string; size: (h: Happened, y: Year) => number; way: 1 | -1; cf?: (c: CashFlow) => Partial<CashFlow>; bs?: (h: Happened, y: Year) => Partial<BalanceSheet>; wrong: (h: Happened, y: Year, before: BalanceSheet) => string; right: (h: Happened, y: Year, before: BalanceSheet) => string }
const PLANTED: Planted[] = [
  {
    id: 'receivables', label: 'The change in receivables has the wrong sign on the cash flow statement', way: 1, size: (h) => 2 * h.receivables, cf: (c) => ({ receivables: -c.receivables }),
    wrong: (h) => `Receivables rose by ${$(h.receivables)}. That is cash the company has not collected, so it should come off, and here it is added. Cash is too high by twice that.`, right: (h, y, b) => `Receivables went from ${$(b.receivables)} to ${$(y.bs.receivables)}, and the cash flow statement takes off ${$(h.receivables)}. They agree.`,
  },
  {
    id: 'inventory', label: 'The change in inventory has the wrong sign on the cash flow statement', way: 1, size: (h) => 2 * h.inventory, cf: (c) => ({ inventory: -c.inventory }),
    wrong: (h) => `Inventory rose by ${$(h.inventory)}. That used cash, so it should come off, and here it is added. Cash is too high by twice that.`, right: (h, y, b) => `Inventory went from ${$(b.inventory)} to ${$(y.bs.inventory)}, and the cash flow statement takes off ${$(h.inventory)}. They agree.`,
  },
  {
    id: 'payables', label: 'The change in payables has the wrong sign on the cash flow statement', way: -1, size: (h) => 2 * h.payables, cf: (c) => ({ payables: -c.payables }),
    wrong: (h) => `Payables rose by ${$(h.payables)}. The company held on to that cash, so it should be added, and here it is taken off. Cash is too low by twice that.`, right: (h, y, b) => `Payables went from ${$(b.payables)} to ${$(y.bs.payables)}, and the cash flow statement adds ${$(h.payables)}. They agree.`,
  },
  {
    id: 'ppe-depreciation', label: 'Depreciation never came off PP&E', way: 1, size: (h) => h.depreciation, bs: (h, y) => ({ ppe: y.bs.ppe + h.depreciation }),
    wrong: (h, y, b) => `PP&E started at ${$(b.ppe)}. Add ${$(h.capex)} of capital spending and you are at ${$(b.ppe + h.capex)}, which is what this page shows. The ${$(h.depreciation)} of depreciation is missing.`, right: (h, y, b) => `PP&E started at ${$(b.ppe)}. Add ${$(h.capex)}, take off ${$(h.depreciation)}, and it is ${$(y.bs.ppe)}, as the page shows.`,
  },
  {
    id: 'ppe-capex', label: 'Capital spending never reached PP&E', way: -1, size: (h) => h.capex, bs: (h, y) => ({ ppe: y.bs.ppe - h.capex }),
    wrong: (h, y, b) => `PP&E started at ${$(b.ppe)}. Take off ${$(h.depreciation)} of depreciation and you are at ${$(b.ppe - h.depreciation)}, which is what this page shows. The ${$(h.capex)} it spent is missing.`, right: (h, y, b) => `PP&E started at ${$(b.ppe)}. Add ${$(h.capex)}, take off ${$(h.depreciation)}, and it is ${$(y.bs.ppe)}, as the page shows.`,
  },
  {
    id: 'retained', label: 'The dividend never came off retained earnings', way: -1, size: (h) => h.dividends, bs: (h, y) => ({ retained: y.bs.retained + h.dividends }),
    wrong: (h, y, b) => `Retained earnings started at ${$(b.retained)}. Adding ${$(y.is.netIncome)} of net income gives ${$(b.retained + y.is.netIncome)}, which is what this page shows. The ${$(h.dividends)} dividend is missing.`, right: (h, y, b) => `Retained earnings started at ${$(b.retained)}. Add ${$(y.is.netIncome)} of net income, take off the ${$(h.dividends)} dividend, and they are ${$(y.bs.retained)}, as the page shows.`,
  },
  {
    id: 'debt', label: 'The loan repayment never came off debt', way: -1, size: (h) => h.repaid, bs: (h, y) => ({ debt: y.bs.debt + h.repaid }),
    wrong: (h, y, b) => `The company paid back ${$(h.repaid)}, and debt still shows the ${$(b.debt)} it owed last year.`, right: (h, y, b) => `Debt went from ${$(b.debt)} to ${$(y.bs.debt)}, and the cash flow statement shows ${$(h.repaid)} repaid. They agree.`,
  },
];
/** The statements as they come out with the mistake in them. */
function plant(p: Planted, y: Year, h: Happened): Year {
  const cf = totalCf({ ...y.cf, ...p.cf?.(y.cf) });
  return { ...y, cf, bs: totalBs({ ...y.bs, ...p.bs?.(h, y), cash: y.bs.cash + cf.change - y.cf.change }) };
}

/** Five things a company did this week, each with two sides. */
const DID: { id: string; text: string; line: string; cash: number; other: [line: string, way: number] }[] = [
  { id: 'loan', text: 'Borrowed from the bank', line: 'debt', cash: 1, other: ['debt', 1] }, { id: 'shares', text: 'Sold new shares', line: 'common', cash: 1, other: ['common', 1] },
  { id: 'machine', text: 'Bought a machine for cash', line: 'ppe', cash: -1, other: ['ppe', 1] }, { id: 'suppliers', text: 'Paid suppliers what it owed them', line: 'payables', cash: -1, other: ['payables', -1] },
  { id: 'customers', text: 'Collected from customers who owed it', line: 'receivables', cash: 1, other: ['receivables', -1] }, { id: 'goods', text: 'Bought goods for cash', line: 'inventory', cash: -1, other: ['inventory', 1] },
  { id: 'dividend', text: 'Paid a dividend', line: 'retained', cash: -1, other: ['retained', -1] },
];

// ------------------------------------------------------------------------------------------------ reading it

interface Measure { id: string; label: string; unit: 'usdm' | 'x' | 'ps'; answer: (s: Sheet, shares: number) => number; decimals?: number; traps: (s: Sheet, shares: number) => (ReturnType<typeof trap> | false)[]; math: (s: Sheet, shares: number) => Step; tells: string }
const ofRows = (rows: Row[]): string => rows.map(([, , v]) => $(v)).join(' + ');
const under = (rows: Row[]): string => (rows.length > 1 ? `(${ofRows(rows)})` : ofRows(rows));
const equity = (s: Sheet): number => total(s.eq);
const MEASURES: Record<string, Measure> = {
  netDebt: { id: 'netDebt', label: 'Net debt', unit: 'usdm', decimals: 0, answer: (s) => at(s, 'debt') - at(s, 'cash'), traps: (s) => [trap(at(s, 'debt'), 'That is all of the debt. Net debt takes off the cash it could repay some of it with.'), trap(at(s, 'debt') + at(s, 'cash'), 'You added the cash. It could repay debt today, so it comes off.'), trap(total(s.cl) + total(s.ll) - at(s, 'cash'), 'You counted every liability. Suppliers and staff are owed money, but they are not lenders.')], math: (s) => step('**Net debt** is the debt less the cash.', `${$(at(s, 'debt'))} - ${$(at(s, 'cash'))} = ${$(at(s, 'debt') - at(s, 'cash'))}`), tells: 'what would still be owed to lenders if it used all its cash today' },
  current: { id: 'current', label: 'Current ratio', unit: 'x', answer: (s) => total(s.ca) / total(s.cl), traps: (s) => [trap(total(s.cl) / total(s.ca), 'That is upside down. Current assets go on top.'), trap(s.assets / total(s.cl), 'You used total assets. Only cash, receivables and inventory are current.'), trap(total(s.ca) / (total(s.cl) + total(s.ll)), 'You divided by every liability. Only the ones due within a year are current.')], math: (s) => step('The **current ratio** is current assets over current liabilities.', `(${ofRows(s.ca)}) / ${under(s.cl)} = ${x(total(s.ca) / total(s.cl), 2)}`), tells: 'whether what comes in over the next year covers what falls due' },
  quick: { id: 'quick', label: 'Quick ratio', unit: 'x', answer: (s) => (total(s.ca) - at(s, 'inventory')) / total(s.cl), traps: (s) => [trap(total(s.ca) / total(s.cl), 'That is the current ratio. The quick ratio leaves out inventory, which may take months to sell.'), trap(at(s, 'cash') / total(s.cl), 'You counted only cash. Money that customers owe is quick as well.')], math: (s) => step('The **quick ratio** leaves out inventory, because it has to be sold first.', `(${$(at(s, 'cash'))} + ${$(at(s, 'receivables'))}) / ${under(s.cl)} = ${x((total(s.ca) - at(s, 'inventory')) / total(s.cl), 2)}`), tells: 'whether it can pay its near bills without selling anything' },
  leverage: { id: 'leverage', label: 'Debt to equity', unit: 'x', answer: (s) => at(s, 'debt') / equity(s), traps: (s) => [trap(equity(s) / at(s, 'debt'), 'That is upside down. Debt goes on top.'), trap(at(s, 'debt') / at(s, 'retained'), 'You left out common stock. Equity is both lines.'), trap((total(s.cl) + total(s.ll)) / equity(s), 'You used every liability. Only the debt goes on top.'), trap(at(s, 'debt') / (at(s, 'debt') + equity(s)), 'That is debt as a share of all the capital. This ratio puts it over equity alone.')], math: (s) => step('**Debt to equity** uses both equity lines.', `${$(at(s, 'debt'))} / (${ofRows(s.eq)}) = ${x(at(s, 'debt') / equity(s), 2)}`), tells: 'how much lenders have put in for each dollar of the owners’' },
  tangible: { id: 'tangible', label: 'Tangible book value', unit: 'usdm', decimals: 0, answer: (s) => equity(s) - at(s, 'goodwill') - at(s, 'intangibles'), traps: (s) => [trap(equity(s), 'That is all of the equity. Tangible book value takes off goodwill and intangible assets.'), trap(equity(s) - at(s, 'goodwill'), 'You left in the intangible assets. Patents and brands come off too.'), trap(s.assets - at(s, 'goodwill') - at(s, 'intangibles'), 'You started from total assets. Start from equity, after everyone else has been paid.')], math: (s) => step('**Tangible book value** is equity without goodwill and intangible assets.', `${ofRows(s.eq)} - ${$(at(s, 'goodwill'))} - ${$(at(s, 'intangibles'))} = ${$(equity(s) - at(s, 'goodwill') - at(s, 'intangibles'))}`), tells: 'what would be left for the owners if goodwill and patents turned out to be worth nothing' },
  perShare: { id: 'perShare', label: 'Book value per share', unit: 'ps', answer: (s, k) => equity(s) / k, traps: (s, k) => [trap(s.assets / k, 'You divided total assets. The owners only have what is left after the liabilities.'), trap(at(s, 'retained') / k, 'You left out common stock. Equity is both lines.')], math: (s, k) => step('**Book value per share** is equity over the number of shares.', `(${ofRows(s.eq)}) / ${n(k)}m = ${ps(equity(s) / k)}`), tells: 'what the books say each share owns, which is rarely what it trades at' },
  invested: { id: 'invested', label: 'Invested capital', unit: 'usdm', decimals: 0, answer: (s) => at(s, 'debt') + equity(s) - at(s, 'cash'), traps: (s) => [trap(at(s, 'debt') + equity(s), 'You left the cash in. It is not at work in the business, so it comes off.'), trap(s.assets - at(s, 'cash'), 'You counted money from suppliers and staff. Invested capital is only what lenders and owners put in.')], math: (s) => step('**Invested capital** is what lenders and owners put in, less the cash that is not in use.', `${$(at(s, 'debt'))} + ${$(equity(s))} - ${$(at(s, 'cash'))} = ${$(at(s, 'debt') + equity(s) - at(s, 'cash'))}`), tells: 'how much money is at work in the business, which is what returns are measured on' },
};

export const drills: Drill[] = [
  drill('acct.bs/sort', 'Where does it sit?', [1, 2, 3], (rng, level) => {
    if (level === 3) {
      const cards = deal(rng, ODD, { asset: 2, liability: 2, equity: 2, off: 2 });
      return {
        kind: 'sort', prompt: rng.pick(['These are the ones people get wrong. Where does each sit on the balance sheet, if it is on there at all?', 'Dana has circled these on a draft balance sheet and written “Where?” next to each one. Where do they go?', 'Some of these belong on the balance sheet and some do not. Say where each one goes.']),
        bins: [{ id: 'asset', label: 'Asset' }, { id: 'liability', label: 'Liability' }, { id: 'equity', label: 'Equity' }, { id: 'off', label: 'Not on it' }], cards,
        hints: ['Has anything been paid, delivered or signed that leaves the company owning something or owing something today?', 'A minus number still belongs to its own side. Depreciation so far stays with the equipment, and shares bought back stay with equity.'],
        solution: solution('Assets are owned, liabilities are owed, and equity is what is left. Plans, promises on both sides, and a brand or a team it built up itself are not on the page.', cards.map((c) => step(`**${c.text}.** ${c.why}`)), 'The page only shows what has already happened and has a cost that can be measured.', 'I ask whether the company owns it, owes it, or has only agreed to something. If it has only agreed, and nobody has delivered or paid yet, it stays off the balance sheet.'),
        seconds: 80,
      };
    }
    const pool = level === 1 ? PLACES.filter((_, i) => PLACES_EASY.has(i)).map(([t, b, w]): Card => [t, SIDE[b], w]) : PLACES;
    const cards = deal(rng, pool, level === 1 ? { asset: 3, liability: 2, equity: 1 } : { ca: 2, la: 2, cl: 2, ll: 1, eq: 1 });
    return {
      kind: 'sort', prompt: level === 1 ? rng.pick(['Which part of the balance sheet does each of these belong to?', 'Does the company own it, owe it, or is it the owners’ share? Put each one in its place.', 'Sort these into the three parts of a balance sheet.']) : rng.pick(['Put each of these in its place on the balance sheet. “Current” means it turns into cash, or has to be paid, within a year.', 'You are typing up a balance sheet from a list. Where does each one go? “Current” means within a year.', 'A lender wants to see what comes due soon and what does not. Sort these. “Current” means within a year.']),
      bins: level === 1 ? [{ id: 'asset', label: 'Asset' }, { id: 'liability', label: 'Liability' }, { id: 'equity', label: 'Equity' }] : [{ id: 'ca', label: 'Current asset' }, { id: 'la', label: 'Long-term asset' }, { id: 'cl', label: 'Current liability' }, { id: 'll', label: 'Long-term liability' }, { id: 'eq', label: 'Equity' }],
      cards,
      hints: ['First ask: does the company own it, does it owe it, or is it what the owners have?', level === 1 ? 'If somebody outside could ask for the money or the service, it is a liability.' : 'Then ask about time. Will it turn into cash, or have to be paid, in the next twelve months?'],
      solution: solution('What it owns, what it owes, and what is left for the owners.', cards.map((c) => step(`**${c.text}.** ${c.why}`)), level === 1 ? 'Assets are what the company owns. Liabilities are what it owes. Equity is the rest.' : 'Current means within a year. That goes for both sides.', 'Assets are what the company owns, liabilities are what it owes, and equity is what is left for the owners. Within each, the things that turn into cash or fall due soonest come first.'),
      seconds: level === 1 ? 50 : 70,
    };
  }),

  drill('acct.bs/both-sides', 'What moves on the page?', [1, 2, 3], (rng, level) => {
    const cards = deal(rng, level === 3 ? MOVES : MOVES.filter((_, i) => MOVES_EASY.has(i)), level === 1 ? { up: 2, down: 2, assets: 2 } : { up: 2, down: 2, assets: 2, claims: 2 });
    const bins = [{ id: 'up', label: 'Both sides grow' }, { id: 'down', label: 'Both sides shrink' }, { id: 'assets', label: 'Only assets change' }, { id: 'claims', label: 'Only liabilities and equity change' }];
    return {
      kind: 'sort', prompt: rng.pick(['What does each of these do to a company’s balance sheet? Leave tax aside.', 'Each of these happened at a company this week. What moved on its balance sheet? Leave tax aside.', '“Every entry has two sides.” For each of these, say which sides move. Leave tax aside.']),
      bins: level === 1 ? bins.slice(0, 3) : bins, cards,
      hints: ['Name the two lines that move. Is each one an asset, or on the other side?', 'Anything that lifts or lowers profit moves retained earnings, which are part of equity.'],
      solution: solution('Name the two lines each time, and the answer follows.', cards.map((c) => step(`**${c.text}.** ${c.why}`)), 'Every entry moves at least two lines and changes both sides by the same amount. That is why the page still balances.', 'I name the two accounts that move. If one is an asset and the other is not, both sides grow or shrink together. If they are on the same side, the total does not change.'),
      seconds: level === 1 ? 60 : 85,
    };
  }),

  drill('acct.bs/missing', 'The missing number', [1, 2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 1) {
      const s = makeSheet(rng, true), rows = [...s.ca, ...s.la, ...s.cl, ...s.ll, ...s.eq], [id, label, value] = rng.pick(rows), left = [...s.ca, ...s.la], isAsset = left.some(([i]) => i === id), full = isAsset ? [...s.cl, ...s.ll, ...s.eq] : left, others = rows.filter(([i]) => i !== id && isAsset === left.some(([j]) => j === i));
      return {
        kind: 'number', prompt: rng.pick([`One number is missing from the balance sheet of ${name}. What is it?`, `A coffee stain covers one line of the balance sheet of ${name}. What was under it?`, `“You don’t need me to send ${low(label)}, you can work it out.” Can you?`]),
        show: [sheetTable(s, name, { hide: id })],
        fields: [blank(id, label, value, 'usdm', { decimals: 0, traps: [
          trap(s.assets, `That is the total of each side. Take off the lines you already know on ${isAsset ? 'the asset side' : 'the liabilities and equity side'}.`),
          ...others.map(([, l, v]) => trap(value + v, `You forgot to take off ${low(l)}, which is on the same side.`)),
          trap(total(others), `That is the sum of the other lines on that side. The missing one is what is left to reach ${$(s.assets)}.`),
        ] })],
        hints: ['One side is complete. Add it up.', `Both sides come to ${$(s.assets)}.`],
        solution: solution(`${label}: ${$(value)}.`, [step(`Add up the side that is complete.`, `${ofRows(full)} = ${$(s.assets)}`), step('The other side has to come to the same total. Take off the lines you know.', `${$(s.assets)}${others.map(([, , v]) => ` - ${$(v)}`).join('')} = ${$(value)}`)], 'Assets equal liabilities plus equity. If you have all the numbers but one, you have them all.', `Assets have to equal liabilities plus equity. ${isAsset ? 'Liabilities and equity come' : 'Assets come'} to ${$(s.assets)}, so the missing line is ${$(value)}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const s = makeSheet(rng, false), L = total(s.cl) + total(s.ll), E = equity(s), lines = [...s.ca, ...s.la, ...s.cl, ...s.ll, ...s.eq];
      // Each way of hiding numbers leaves just enough to work the rest out.
      const hidden = new Set(rng.pick([['inventory', 'assets', 'debt', 'equity', 'claims'], ['ppe', 'assets', 'payables', 'retained', 'equity'], ['currentAssets', 'goodwill', 'liabilities', 'retained', 'claims'], ['receivables', 'assets', 'liabilities', 'debt', 'equity'], ['cash', 'intangibles', 'claims', 'liabilities', 'common']]));
      const cell = (id: string, v: number) => (hidden.has(id) ? ask(v, 'usdm', { decimals: 0, traps: [
        id === 'claims' && trap(E, 'That is equity alone. Liabilities go in as well.'), id === 'equity' && trap(s.assets, 'That is the whole side. Equity is what is left after the liabilities.'), id === 'retained' && trap(E, 'That is all of equity. Take off common stock.'),
        id === 'assets' && trap(total(s.ca), 'Those are the current assets. The long-term ones go in too.'), id === 'debt' && trap(at(s, 'debt') + at(s, 'dtl'), 'The deferred tax liability is still in there. It has its own line.'),
      ] }) : v);
      const row = ([id, label, v]: Row) => ({ label, cells: [cell(id, v)] }), sub = (id: string, label: string, v: number) => ({ label, cells: [cell(id, v)], total: true });
      const value: Record<string, number> = { ...Object.fromEntries(lines.map(([id, , v]) => [id, v])), currentAssets: total(s.ca), assets: s.assets, liabilities: L, equity: E, claims: s.assets };
      const names: Record<string, string> = { ...LABELS, currentAssets: 'Current assets', assets: 'Total assets', liabilities: 'Total liabilities', equity: 'Total equity', claims: 'Liabilities and equity' };
      const how: Record<string, string> = {
        currentAssets: `${ofRows(s.ca)} = ${$(total(s.ca))}`, assets: hidden.has('claims') ? `${$(total(s.ca))} + ${ofRows(s.la)} = ${$(s.assets)}` : `${$(s.assets)} = ${$(s.assets)}`, liabilities: hidden.has('debt') ? `${$(s.assets)} - ${$(E)} = ${$(L)}` : `${ofRows([...s.cl, ...s.ll])} = ${$(L)}`,
        equity: hidden.has('debt') && hidden.has('liabilities') ? `${ofRows(s.eq)} = ${$(E)}` : `${$(s.assets)} - ${$(L)} = ${$(E)}`, claims: `${$(s.assets)} = ${$(s.assets)}`,
        retained: `${$(E)} - ${$(at(s, 'common'))} = ${$(at(s, 'retained'))}`, common: `${$(E)} - ${$(at(s, 'retained'))} = ${$(at(s, 'common'))}`,
      };
      const parts = (id: string): string => { const group = s.ca.some(([i]) => i === id) ? s.ca : s.la.some(([i]) => i === id) ? s.la : [...s.cl, ...s.ll], whole_ = group === s.ca ? total(s.ca) : group === s.la ? s.assets : L, more = group === s.la ? ` - ${$(total(s.ca))}` : ''; return `${$(whole_)}${more}${group.filter(([i]) => i !== id).map(([, , v]) => ` - ${$(v)}`).join('')} = ${$(value[id])}`; };
      const first = ['currentAssets', 'assets', 'claims', 'cash', 'receivables', 'inventory', 'ppe', 'intangibles', 'goodwill', 'equity', 'liabilities', 'payables', 'debt', 'retained', 'common'];
      const order = hidden.has('debt') && hidden.has('liabilities') ? first.map((i) => (i === 'equity' ? 'liabilities' : i === 'liabilities' ? 'equity' : i)).sort((a, b) => (a === 'equity' ? -1 : 0) - (b === 'equity' ? -1 : 0)) : first;
      const fill = (id: string): string => `${names[id]} ${['receivables', 'payables', 'intangibles', 'retained'].includes(id) ? 'are' : 'is'} what is missing from ${s.ca.some(([i]) => i === id) ? 'current assets' : s.la.some(([i]) => i === id) ? 'total assets' : s.eq.some(([i]) => i === id) ? 'total equity' : 'total liabilities'}.`;
      const why: Record<string, string> = {
        claims: 'Liabilities and equity come to the same total as the assets.', assets: hidden.has('claims') ? 'Add up the assets: the current ones, then the rest.' : 'Total assets are the same as liabilities and equity, which the page gives.', currentAssets: 'Add up cash, receivables and inventory.',
        liabilities: hidden.has('debt') ? 'Total liabilities are the whole side less equity.' : 'Add up the liabilities.', equity: hidden.has('debt') && hidden.has('liabilities') ? 'Add up the two equity lines.' : 'Total equity is the whole side less the liabilities.',
      };
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: rng.pick([`Somebody spilled coffee on the balance sheet of ${name}. Fill in the five numbers that are gone.`, `The file for ${name} came through with five numbers missing. Put them back.`, `Five cells of the balance sheet of ${name} show an error. What should they say?`]),
        head: ['$ in millions', 'Today'],
        rows: [...s.ca.map(row), sub('currentAssets', 'Current assets', total(s.ca)), ...s.la.map(row), sub('assets', 'Total assets', s.assets), ...s.cl.map(row), ...s.ll.map(row), sub('liabilities', 'Total liabilities', L), ...s.eq.map(row), sub('equity', 'Total equity', E), sub('claims', 'Liabilities and equity', s.assets)],
        hints: ['Look for a block with only one number missing, and start there.', 'The two grand totals are the same number. If you have one, you have the other.'],
        solution: solution(`${[...hidden].map((id) => `${names[id]} ${$(value[id])}`).join(', ')}.`, order.filter((id) => hidden.has(id)).map((id) => step(why[id] ?? fill(id), how[id] ?? parts(id))), 'Every subtotal gives you one missing number, and the two sides being equal gives you one more.'),
        seconds: 100,
      };
    }
    if (rng.chance(0.5)) {
      const v = draw(rng, (r) => { const cash = r.step(10, 80, 5), other = r.step(40, 200, 10), ratio = r.pick([1.25, 1.5, 2, 2.5]), long = r.step(100, 600, 20), lev = r.pick([0.5, 1, 1.5, 2, 3]), current = cash + other, cl = current / ratio, capital = current + long - cl, eq = capital / (1 + lev); return { cash, other, ratio, long, lev, current, cl, capital, eq, debt: capital - eq }; }, (v) => whole(v.cl, v.eq, v.debt) && v.eq > 20);
      return {
        kind: 'number', prompt: `All you have from the balance sheet of ${name} is what is below. Debt is its only long-term liability. How much debt and how much equity does it have?`,
        show: [facts([fact('Cash', v.cash, 'usdm', 0), fact('Receivables and inventory', v.other, 'usdm', 0), fact('PP&E and goodwill', v.long, 'usdm', 0), fact('Current ratio', v.ratio, 'x', 2), fact('Debt to equity', v.lev, 'x', 1)])],
        fields: [
          blank('debt', 'Debt', v.debt, 'usdm', { decimals: 0, traps: [trap(v.eq, 'You have the two the wrong way round.'), trap(((v.current + v.long) * v.lev) / (1 + v.lev), 'You shared out all of the assets. Current liabilities have a claim on them first.')] }),
          blank('equity', 'Equity', v.eq, 'usdm', { decimals: 0, traps: [trap(v.debt, 'You have the two the wrong way round.'), trap((v.current + v.long) / (1 + v.lev), 'You shared out all of the assets. Current liabilities have a claim on them first.'), trap(v.capital / v.lev, `You divided by ${n(v.lev)}. For each $1 of equity there is ${$1(v.lev)} of debt, so the two together are ${$1(1 + v.lev)}.`)] }),
        ],
        hints: ['Current assets and the current ratio give you current liabilities.', `Debt and equity together are ${$(v.capital)}. For each $1 of equity there is ${$1(v.lev)} of debt.`],
        solution: solution(`Debt of ${$(v.debt)} and equity of ${$(v.eq)}.`, [
          step('Current assets over the current ratio gives current liabilities.', `(${$(v.cash)} + ${$(v.other)}) / ${n(v.ratio, 2)} = ${$(v.cl)}`), step('Take those off total assets. What is left was put in by lenders and owners.', `${$(v.current)} + ${$(v.long)} - ${$(v.cl)} = ${$(v.capital)}`),
          step(`For each $1 of equity there is ${$1(v.lev)} of debt, so equity is one part in ${n(1 + v.lev)}.`, `${$(v.capital)} / ${n(1 + v.lev)} = ${$(v.eq)}`), step('The rest is debt.', `${$(v.capital)} - ${$(v.eq)} = ${$(v.debt)}`),
        ], 'A ratio is an equation. Each one you are given lets you find one more number.', `Current liabilities are ${n(v.current)} over ${n(v.ratio)}, which is ${n(v.cl)}. That leaves ${n(v.capital)} for debt and equity, and at ${x(v.lev)} debt to equity it splits into ${n(v.debt)} and ${n(v.eq)}.`),
        seconds: 120,
      };
    }
    const v = draw(rng, (r) => { const net = r.step(60, 400, 10), cash = r.step(20, 90, 5), other = r.step(30, 150, 5), share = r.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), debt = net + cash, liabilities = debt + other; return { net, cash, other, share, debt, liabilities, assets: liabilities / (1 - share) }; }, (v) => whole(v.assets, v.assets * v.share) && v.assets * v.share > 30);
    return {
      kind: 'number', prompt: `A report on ${name} gives you four numbers and no balance sheet. What are its total assets, and how much of them belongs to the owners?`,
      show: [facts([fact('Net debt', v.net, 'usdm', 0), fact('Cash', v.cash, 'usdm', 0), fact('Liabilities other than debt', v.other, 'usdm', 0), fact('Equity as a share of total assets', v.share, 'pct', 0)])],
      fields: [
        blank('assets', 'Total assets', v.assets, 'usdm', { decimals: 0, traps: [trap((v.net + v.other) / (1 - v.share), 'You used net debt. The balance sheet shows all of the debt, so add the cash back.'), trap(v.liabilities / v.share, `You divided by equity’s ${pct(v.share)}. The liabilities are the other ${pct(1 - v.share)}.`), trap(v.liabilities * (1 + v.share), `You added ${pct(v.share)} of the liabilities. The ${pct(v.share)} is a share of total assets.`), trap(v.liabilities, 'Those are the liabilities. The owners’ part comes on top.')] }),
        blank('equity', 'Equity', v.assets * v.share, 'usdm', { decimals: 0, traps: [trap(v.liabilities, 'That is what is owed. Equity is the rest.'), trap(v.liabilities * v.share, `That is ${pct(v.share)} of the liabilities. It should be ${pct(v.share)} of total assets.`)] }),
      ],
      hints: ['Net debt is debt less cash. The balance sheet shows the full debt.', `All the liabilities come to ${$(v.liabilities)}. What share of total assets is that?`],
      solution: solution(`Total assets of ${$(v.assets)}, of which ${$(v.assets * v.share)} is equity.`, [
        step('Add the cash back to get all of the debt.', `${$(v.net)} + ${$(v.cash)} = ${$(v.debt)}`), step('Add the other liabilities.', `${$(v.debt)} + ${$(v.other)} = ${$(v.liabilities)}`),
        step(`If equity is ${pct(v.share)} of total assets, liabilities are the other ${pct(1 - v.share)}.`, `${$(v.liabilities)} / ${pct(1 - v.share)} = ${$(v.assets)}`), step('Equity is the rest.', `${$(v.assets)} - ${$(v.liabilities)} = ${$(v.assets * v.share)}`),
      ], 'Net debt is a sum somebody did for you. Undo it before you put it on a balance sheet.', `Net debt plus cash is ${n(v.debt)} of debt, and with the other liabilities that is ${n(v.liabilities)}. That is ${pct(1 - v.share)} of the total, so assets are ${n(v.assets)} and equity is ${n(v.assets * v.share)}.`),
      seconds: 110,
    };
  }),

  drill('acct.bs/off-by', 'The balance sheet is off', [1, 2, 3], (rng, level) => {
    const name = maker(rng);
    if (level === 1) {
      const s = makeSheet(rng, true, (t) => at(t, 'cash') >= 40 && at(t, 'payables') >= 30 && at(t, 'receivables') >= 40 && at(t, 'retained') >= 40), did = rng.some(DID, 5), missed = rng.pick(did);
      const amounts = draw(rng, (r) => did.map(() => r.int(4, 28)), (v) => new Set(v).size === v.length && at(s, 'cash') + sum(did.map((d, i) => d.cash * v[i])) >= 5), of = (id: string) => amounts[did.findIndex((d) => d.id === id)];
      const now = (id: string): number => at(s, id) + (id === 'cash' ? sum(did.map((d, i) => d.cash * amounts[i])) : sum(did.map((d, i) => (d.other[0] === id && d !== missed ? d.other[1] * amounts[i] : 0))));
      const left = [...s.ca, ...s.la], right = [...s.cl, ...s.ll, ...s.eq], A = sum(left.map(([id]) => now(id))), C = sum(right.map(([id]) => now(id))), gap = of(missed.id);
      const table: Block = { type: 'table', title: name, head: ['$ in millions', 'Before', 'After'], decimals: 0, totals: [left.length, left.length + right.length + 1], rows: [...left.map(([id, label, v]) => [label, v, now(id)]), ['Total assets', s.assets, A], ...right.map(([id, label, v]) => [label, v, now(id)]), ['Liabilities and equity', s.assets, C]] };
      const change = (d: (typeof DID)[number]) => `${d.other[1] > 0 ? 'up' : 'down'} ${$(of(d.id))}`;
      return {
        kind: 'choice', prompt: rng.pick([`${name} did five things this week. Theo typed them in, and now the balance sheet is off by ${$(gap)}. Which line did he forget?`, `Five things happened at ${name} this week. The balance sheet matched before, and now it is off by ${$(gap)}. Which line was never changed?`, `“It balanced on Monday.” After five entries, the two sides at ${name} are ${$(gap)} apart. Which line was missed?`]),
        show: [facts(did.map((d, i) => fact(d.text, amounts[i], 'usdm', 0)), 'What happened'), table],
        options: options(LABELS[missed.line], `It should be ${change(missed)}, and it still shows ${$(at(s, missed.line))}. That is the whole gap.`, did.filter((d) => d !== missed).map((d) => [LABELS[d.line], `${LABELS[d.line]} went from ${$(at(s, d.line))} to ${$(now(d.line))}, which is the ${$(of(d.id))} it should be. That line is right.`])),
        hints: [`Which of the five was for ${$(gap)}?`, 'Each one moves two lines. Cash has all of them. Look at the other line.'],
        solution: solution(`${LABELS[missed.line]}. The ${$(gap)} went through cash and never reached the other line.`, [
          step(`Find the entry that is the same size as the gap: **${missed.text.toLowerCase()}**, ${$(gap)}.`), step(`It should move ${low(LABELS[missed.line])} ${change(missed)}. The line did not move at all.`, `${$(at(s, missed.line))} ${missed.other[1] > 0 ? '+' : '-'} ${$(gap)} = ${$(at(s, missed.line) + missed.other[1] * gap)}`),
          step(`Put that in, and both sides come to ${$(left.some(([i]) => i === missed.line) ? C : A)}.`),
        ], 'When the page is off by an amount you recognize, one side of that entry is missing.', `I look for an entry of exactly ${$(gap)}. The company ${missed.text[0].toLowerCase() + missed.text.slice(1)}, and that moved cash, but ${low(LABELS[missed.line])} never changed.`),
        seconds: 70,
      };
    }
    if (level === 2) {
      const sizes = (h: Happened, y: Year) => PLANTED.map((p) => p.size(h, y)), plain_ = (h: Happened) => [h.receivables, h.inventory, h.payables, h.depreciation, h.capex, h.dividends, h.repaid];
      // Every candidate would leave a gap of its own size, so the size alone can be trusted.
      const t = tiedYear(rng, { ok: (y, h) => new Set([...sizes(h, y.year), ...plain_(h).slice(0, 3)]).size === PLANTED.length + 3 && y.year.bs.cash > 2 * h.payables + 5 }), h = t.happened, p = rng.pick(PLANTED), bad = plant(p, t.year, h), gap = p.size(h, t.year), up = p.way > 0;
      const rest = rng.some(PLANTED.filter((q) => q !== p && (p.id.startsWith('ppe') ? !q.id.startsWith('ppe') : true)), 6).filter((q, i, a) => !q.id.startsWith('ppe') || a.findIndex((z) => z.id.startsWith('ppe')) === i).slice(0, 3);
      const half = p.cf !== undefined;
      return {
        kind: 'choice', prompt: rng.pick([`The model of ${name} does not balance. Assets come out ${$(gap)} ${up ? 'above' : 'below'} liabilities and equity. There is one mistake. Which is it?`, `Dana sends back your model of ${name}: “Off by ${$(gap)}.” Assets are ${up ? 'higher' : 'lower'} than the other side. What did you get wrong?`, `It is late, and the balance sheet of ${name} is off by ${$(gap)}, with assets on the ${up ? 'high' : 'low'} side. One entry is wrong. Which?`]),
        show: [statement('cf', [['This year', bad.cf]], 'Cash flow statement'), statement('bs', [['Last year', t.before], ['This year', bad.bs]], 'Balance sheet')],
        options: options(p.label, p.wrong(h, t.year, t.before), rest.map((q) => [q.label, q.right(h, t.year, t.before)])),
        hints: [`Look for something of ${$(gap)} that was left out. Then look for something of ${$(gap / 2)}, half of that, that went the wrong way.`, 'Take each line of the balance sheet, find its change, and look for the same number on the cash flow statement.'],
        solution: solution(`${p.label}.`, [
          step(`Look at the size. The gap is ${$(gap)}, so either ${$(gap)} was left out or ${$(gap / 2)} has the wrong sign. A wrong sign counts twice.`), step(`Look at the direction. Assets are too ${up ? 'high, or the other side is too low' : 'low, or the other side is too high'}.`),
          step(p.wrong(h, t.year, t.before)), step(`Fix it, and both sides come to ${$(t.year.bs.assets)}.`),
        ], half ? 'If half the gap is on your cash flow statement, check that line for a wrong sign first.' : 'If the gap itself is on your cash flow statement, one side of that entry never reached the balance sheet.', `I check whether the gap, or half of it, is a number I recognize. Here ${half ? `half the gap is ${$(gap / 2)}` : `the gap is ${$(gap)}`}, so I go straight to that line. ${p.wrong(h, t.year, t.before)}`),
        seconds: 120,
      };
    }
    // One gap, four mistakes that all look about the right size. Only one has the right size and the right direction.
    const gap = rng.step(8, 40, 2), way = rng.pick([1, -1] as const), total_ = rng.step(300, 900, 20), right = rng.pick(SLIPS.filter((s) => s.way === way)), rightAmount = gap / right.times;
    const family = (s: Slip) => s.id.split('-')[0], wrong = draw(rng, (r) => r.some(SLIPS.filter((s) => family(s) !== family(right)), 3).map((s) => ({ s, amount: r.pick([gap, gap / 2]) })), (w) => new Set(w.map(({ s }) => family(s))).size === 3 && w.every(({ s, amount }) => s.way !== way || s.times * amount !== gap) && w.some(({ s, amount }) => s.way !== way && s.times * amount === gap) && w.some(({ s, amount }) => s.way === way && s.times * amount !== gap));
    const why = (s: Slip, amount: number): string => `${effect(s, amount)} ${s.way !== way ? `Here they are ${way > 0 ? 'above' : 'below'} it.` : `The gap here is ${$(gap)}.`}`;
    const all: [Slip, number][] = [[right, rightAmount], ...wrong.map(({ s, amount }): [Slip, number] => [s, amount])];
    return {
      kind: 'choice', prompt: rng.pick([`Total assets at ${name} come out ${$(gap)} ${way > 0 ? 'above' : 'below'} liabilities and equity. There is one mistake in the model. Which of these would explain it?`, `The model of ${name} has assets ${$(gap)} ${way > 0 ? 'higher' : 'lower'} than liabilities and equity. Four people offer an explanation. Who is right?`, `Renata looks at the check row for ${name}: assets are ${$(gap)} too ${way > 0 ? 'high' : 'low'}. “One entry did that.” Which one?`]),
      show: [facts([fact('Total assets', total_ + (way > 0 ? gap : 0), 'usdm', 0), fact('Liabilities and equity', total_ + (way > 0 ? 0 : gap), 'usdm', 0)])],
      options: options(right.says($(rightAmount)), effect(right, rightAmount), wrong.map(({ s, amount }) => [s.says($(amount)), why(s, amount)])),
      hints: ['For each one, ask which line of the balance sheet ends up wrong, and whether it is too high or too low.', 'An entry that was left out shows up once. An entry that went the wrong way shows up twice.'],
      solution: solution(`${right.says($(rightAmount))}.`, [
        step(`Assets are ${way > 0 ? 'above' : 'below'} the other side. So an asset is too ${way > 0 ? 'high' : 'low'}, or a liability or equity line is too ${way > 0 ? 'low' : 'high'}.`),
        step('Take the four in turn. How big a gap does each leave, and which way?', undefined, { type: 'table', head: ['The mistake', 'Assets against the other side'], rows: all.map(([s, a]) => [s.says($(a)), `${$(a * s.times)} ${s.way > 0 ? 'above' : 'below'}`]) }),
        step(effect(right, rightAmount)),
      ], 'Check the size and the direction. Left out counts once, and the wrong sign counts twice.', `The gap is ${$(gap)} with assets on the ${way > 0 ? 'high' : 'low'} side, so I look for ${$(gap)} left out or ${$(gap / 2)} with the wrong sign, and then I check the direction.`),
      seconds: 110,
    };
  }),

  drill('acct.bs/retained', 'Roll retained earnings', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const start = rng.step(80, 600, 5), net = rng.step(20, 120, 1), paid = rng.int(4, Math.max(6, Math.floor(net * 0.6))), end = start + net - paid, find = rng.pick(['end', 'paid', 'net', 'end'] as const);
      const answer = { end, paid, net }[find], label = { end: 'Retained earnings at the end', paid: 'Dividends paid', net: 'Net income' }[find];
      return {
        kind: 'number', prompt: { end: `${name} closes its books for the year. What are retained earnings now?`, paid: `${name} does not say what dividend it paid. Can you work it out from its retained earnings?`, net: `You have last year’s and this year’s balance sheets for ${name}, and the dividend. What was its net income?` }[find],
        show: [facts([fact('Retained earnings at the start', start, 'usdm', 0), find !== 'net' && fact('Net income', net, 'usdm', 0), find !== 'paid' && fact('Dividends paid', paid, 'usdm', 0), find !== 'end' && fact('Retained earnings at the end', end, 'usdm', 0)])],
        fields: [blank(find, label, answer, 'usdm', { decimals: 0, traps: find === 'end' ? [trap(start + net, 'You left out the dividend. It is paid out of these profits, so it comes off.'), trap(start + net + paid, 'You added the dividend. It leaves the company, so it comes off.'), trap(net - paid, 'That is what this year added. Start from what was already there.'), trap(start - paid, 'You left out this year’s net income.')] : find === 'paid' ? [trap(end - start, 'That is how much retained earnings rose. The dividend is why they did not rise by all of net income.'), trap(net + end - start, 'You added the rise. Take it off net income, and what is missing was paid out.')] : [trap(end - start, 'That is only the part it kept. It earned the dividend as well.'), trap(end - start - paid, 'You took the dividend off again. It has already left retained earnings, so add it back.')] })],
        hints: ['Profits go in, and dividends come out.', find === 'end' ? `Start at ${$(start)}.` : `Retained earnings rose by ${$(end - start)}.`],
        solution: solution(`${label}: ${$(answer)}.`, find === 'end' ? [step('Add what it earned and take off what it paid out.', `${$(start)} + ${$(net)} - ${$(paid)} = ${$(end)}`)] : [step('How much did retained earnings rise?', `${$(end)} - ${$(start)} = ${$(end - start)}`), find === 'paid' ? step('It earned more than that. The rest was paid out.', `${$(net)} - ${$(end - start)} = ${$(paid)}`) : step('It paid a dividend as well, and it had to earn that too.', `${$(end - start)} + ${$(paid)} = ${$(net)}`)], 'Retained earnings go up by net income and down by dividends.', { end: `Retained earnings start at ${n(start)}, go up by ${n(net)} of net income and down by ${n(paid)} of dividends, and end at ${n(end)}.`, paid: `Retained earnings rose by ${n(end - start)} in a year when it earned ${n(net)}. The other ${n(paid)} was paid out.`, net: `Retained earnings rose by ${n(end - start)} after a dividend of ${n(paid)}, so it earned ${n(net)}.` }[find]),
        seconds: 35,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const start = r.step(100, 700, 10), preTax = r.step(20, 160, 4), net = preTax * 0.75, payout = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]); return { start, preTax, net, payout, paid: net * payout, stock: r.step(3, 15, 1), back: r.step(10, 40, 5), capex: r.step(15, 60, 5) }; }, (v) => whole(v.net, v.paid)), end = v.start + v.net - v.paid;
      return {
        kind: 'number', prompt: rng.pick([`Here is what happened at ${name} this year. What do retained earnings come to, and how much of the profit did it keep?`, `You have a list of what ${name} did this year. Some of it has nothing to do with retained earnings. Roll them forward.`]),
        show: [facts(rng.shuffle([fact('Retained earnings at the start', v.start, 'usdm', 0), fact('Pre-tax income', v.preTax, 'usdm', 0), fact('Tax rate', 0.25, 'pct'), fact('Dividends, as a share of net income', v.payout, 'pct', 0), fact('Shares bought back, kept as treasury stock', v.back, 'usdm', 0), fact('Spent on new equipment', v.capex, 'usdm', 0), fact('New shares sold', v.stock, 'usdm', 0)]))],
        fields: [
          blank('kept', 'Added this year', v.net - v.paid, 'usdm', { decimals: 0, traps: [trap(v.net, 'That is all of net income. Some of it was paid out.'), trap(v.paid, 'That is the part it paid out.'), trap(v.preTax * (1 - v.payout), 'You used pre-tax income. The government takes its share first.')] }),
          blank('end', 'Retained earnings at the end', end, 'usdm', { decimals: 0, traps: [trap(end - v.back, 'You took off the shares it bought back. Here they are treasury stock, a line of their own in equity.'), trap(end + v.stock, 'You added the new shares. That money goes into common stock.'), trap(end - v.capex, 'You took off the equipment. It is an asset, and it reaches profit later, as depreciation.'), trap(v.start + v.net, 'You left out the dividends.')] }),
        ],
        hints: ['Only two things move retained earnings here: net income and dividends.', `Net income is ${$(v.net)}.`],
        solution: solution(`It kept ${$(v.net - v.paid)}, which takes retained earnings to ${$(end)}.`, [step('Net income is what is left after tax.', `${$(v.preTax)} * 75% = ${$(v.net)}`), step(`It paid out ${pct(v.payout)} of that and kept the rest.`, `${$(v.net)} * ${pct(1 - v.payout)} = ${$(v.net - v.paid)}`), step('Add it to what was there.', `${$(v.start)} + ${$(v.net - v.paid)} = ${$(end)}`), step('The new shares go to common stock, the shares it bought are treasury stock, and the equipment is PP&E. None of them touches retained earnings.')], 'In an ordinary year only net income and dividends go through retained earnings.', `Net income is ${n(v.net)} after tax, and it paid out ${pct(v.payout)}, so ${n(v.net - v.paid)} stays. That takes retained earnings from ${n(v.start)} to ${n(end)}.`),
        seconds: 80,
      };
    }
    if (rng.chance(0.5)) {
      const v = draw(rng, (r) => { const start = r.step(100, 500, 10), first = r.step(20, 100, 10), growth = r.pick([0.1, 0.2, 0.5]), payout = r.pick([0.2, 0.25, 0.4, 0.5]), years = [first, first * (1 + growth), first * (1 + growth) ** 2]; return { start, first, growth, payout, years, all: sum(years) }; }, (v) => whole(...v.years, v.all * v.payout, v.all * (1 - v.payout))), end = v.start + v.all * (1 - v.payout);
      return {
        kind: 'number', prompt: `Retained earnings at ${name} are ${$(v.start)} today. It earns ${$(v.first)} next year, and net income grows ${pct(v.growth)} a year after that. It pays out ${pct(v.payout)} of net income every year. Where are retained earnings after three years?`,
        fields: [blank('end', 'Retained earnings in three years', end, 'usdm', { decimals: 0, traps: [trap(v.start + v.all, 'You left out the dividends.'), trap(v.start + 3 * v.first * (1 - v.payout), 'You used the first year’s profit three times. It grows.'), trap(v.start + v.all * v.payout, 'You added the part it pays out. Add the part it keeps.'), trap(v.all * (1 - v.payout), 'That is what three years add. Start from what is there today.'), trap(v.start * (1 + v.growth) ** 3, 'You grew retained earnings. It is net income that grows, and only the part it keeps is added.')] })],
        hints: ['Write down net income for the three years first.', `The three years add up to ${$(v.all)}. It keeps ${pct(1 - v.payout)} of that.`],
        solution: solution(`${$(end)}.`, [step('Net income for the three years.', `${v.years.map((y) => $(y)).join(' + ')} = ${$(v.all)}`), step(`It keeps ${pct(1 - v.payout)} of all of it.`, `${$(v.all)} * ${pct(1 - v.payout)} = ${$(v.all * (1 - v.payout))}`), step('Add that to where it starts.', `${$(v.start)} + ${$(v.all * (1 - v.payout))} = ${$(end)}`)], 'When the payout is the same every year, add up the profits first and take the kept share once.', `Profits are ${v.years.map((y) => n(y)).join(', ')}, or ${n(v.all)} in all. It keeps ${pct(1 - v.payout)}, which is ${n(v.all * (1 - v.payout))}, so retained earnings reach ${n(end)}.`),
        seconds: 90,
      };
    }
    const v = draw(rng, (r) => { const hole = r.step(40, 300, 10), loss = r.step(10, 60, 5), first = r.step(20, 80, 5), up = r.step(10, 40, 5), years = [-loss, first, first + up, first + 2 * up, first + 3 * up, first + 4 * up]; let left = -hole, count = 0; for (const y of years) { left += y; count += 1; if (left > 0) break; } return { hole, loss, first, up, years, count, left }; }, (v) => v.left > 0 && v.count >= 4 && !v.years.some((_, i) => sum(v.years.slice(0, i + 1)) === v.hole)), run = v.years.slice(0, v.count).map((_, i) => sum(v.years.slice(0, i + 1)) - v.hole);
    return {
      kind: 'number', prompt: `${name} has lost ${$(v.hole)} since it began, so its retained earnings are negative. It expects to lose ${$(v.loss)} next year, earn ${$(v.first)} the year after, and add ${$(v.up)} to that profit every year from then on. It pays no dividends. In which year do retained earnings turn positive, and what are they then?`,
      fields: [
        blank('year', 'Year, counting next year as 1', v.count, 'num', { decimals: 0, within: { abs: 0 }, traps: [trap(2, 'That is when it first makes a profit. The old losses have to be earned back first.'), trap(v.count - 1, `At the end of that year it is still ${$(-(run[v.count - 2] ?? 0))} short.`)] }),
        blank('left', 'Retained earnings then', v.left, 'usdm', { decimals: 0, traps: [trap(v.years[v.count - 1], 'That is the profit of that year. Take off what was still to be earned back.')] }),
      ],
      hints: [`Start at -${$(v.hole)} and go down before you go up.`, `After next year it is at -${$(v.hole + v.loss)}.`],
      solution: solution(`In year ${v.count}, at ${$(v.left)}.`, [step('Add each year’s profit to the running total.', undefined, { type: 'table', head: ['$ in millions', 'Net income', 'Retained earnings'], rows: run.map((r, i) => [`Year ${i + 1}`, v.years[i], r]), decimals: 0 }), step(`It crosses zero in year ${v.count}.`, `${n(run[v.count - 2])} + ${n(v.years[v.count - 1])} = ${n(v.left)}`)], 'Making a profit is one thing. Earning back every past loss comes later.', `It starts ${n(v.hole)} in the hole and digs to ${n(v.hole + v.loss)} next year. Adding the profits after that, it comes out ahead in year ${v.count}, at ${n(v.left)}.`),
      seconds: 100,
    };
  }),

  drill('acct.bs/read', 'Read a balance sheet', [1, 2, 3], (rng, level) => {
    const name = maker(rng), shares = rng.pick([10, 20, 25, 40, 50]), clean = (v: number, by: number) => whole(v * by);
    const pick = level === 1 ? ['netDebt', 'current'] : level === 2 ? rng.some(['quick', 'leverage', 'perShare', 'current'], 2) : [...rng.some(['tangible', 'invested'], 2), 'leverage'].slice(0, 2 + (rng.chance(0.5) ? 1 : 0)), ms = pick.map((id) => MEASURES[id]);
    const s = makeSheet(rng, level === 1, (t) => ms.every((k) => k.unit === 'usdm' || clean(k.answer(t, shares), k.unit === 'ps' ? 4 : 10)) && at(t, 'debt') > at(t, 'cash') + 20 && total(t.ca) !== total(t.cl) && total(t.ca) / total(t.cl) < 4);
    const wanted = list(ms.map((k) => low(k.label)));
    return {
      kind: 'number', prompt: rng.pick([`Here is the balance sheet of ${name}. Give its ${wanted}.`, `You have one minute with the balance sheet of ${name}. What are its ${wanted}?`, `Dana wants the ${wanted} of ${name} for a profile page.`]),
      show: [sheetTable(s, name), ...(pick.includes('perShare') ? [facts([fact('Shares', shares, 'shares')])] : [])],
      fields: ms.map((k) => blank(k.id, k.label, k.answer(s, shares), k.unit, { decimals: k.decimals ?? (k.unit === 'ps' ? 2 : 1), traps: k.traps(s, shares) })),
      hints: ['Pick out the lines each one needs before you add anything.', `Current items here are ${list([...s.ca, ...s.cl].map(([, l]) => l.toLowerCase()))}. Equity is common stock and retained earnings together.`],
      solution: solution(`${ms.map((k) => `${k.label} ${k.unit === 'usdm' ? $(k.answer(s, shares)) : k.unit === 'x' ? x(k.answer(s, shares), 2) : ps(k.answer(s, shares))}`).join(', ')}.`, ms.map((k) => k.math(s, shares)), 'Know which lines go into each measure. The sums are easy after that.', `${ms.map((k) => `${k.label} tells you ${k.tells}`).join('. ')}.`),
      seconds: level === 1 ? 70 : 90,
    };
  }),
];

/** "$1.50" for a rate per dollar. */
function $1(v: number): string { return `$${Number.isInteger(v) ? v : v.toFixed(2)}`; }
