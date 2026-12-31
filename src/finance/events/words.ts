/**
 * The engine's own words: amounts inside a sentence, and a true reason for any line an event has nothing special to say about.
 * An event writes its own reasons where the reason is the lesson. Everything else (totals, cash, net income on its way through) comes from here.
 */
import { a, cap, list, say } from '~/core/fmt';
import { roundTo } from '~/core/num';
import type { Rich } from '~/core/exercise';
import { lineInfo, LINES, partsOf, type Line, type LineInfo } from '../accounts';

export type Moves = Record<Line, number>;

const places = (x: number): number => (Math.abs(x * 100 - Math.round(x * 100)) < 1e-6 ? 2 : Math.abs(x) < 1 ? 3 : 1);
/** "$7.5m", "-$4m". Amounts that come out even keep a second decimal ("$2.25m"), so the sums on the page add up, and small ones a third ("$0.025m"). */
export const $ = (x: number): string => say(x, 'usdm', places(x));
/** The amount exactly as `$` writes it: 58.34477 is 58.3, and 2.25 stays 2.25. */
export const written = (x: number): number => roundTo(x, places(x));
export const pct = (x: number): string => say(x, 'pct', Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-6 ? 1 : 2);
export { a };
export const A = (x: string | number): string => cap(a(x));
/** What goes after "is" or "are": "up $7.5m", "down $4m", "unchanged". */
export const by = (x: number): string => (x > 0 ? `up ${$(x)}` : x < 0 ? `down ${$(-x)}` : 'unchanged');
/** The way a statement prints it: "+$7.5m", "-$4m". */
export const signed = (x: number): string => (x > 0 ? '+' : '') + $(x);

const is = (l: LineInfo): string => (l.plural ? 'are' : 'is');
const at = (m: Moves, id: Line): number => m[id] ?? 0;
const moving = (id: Line, m: Moves): LineInfo[] => partsOf(id).filter((p) => m[p.id]);
const printed = (ls: readonly LineInfo[], m: Moves): string => list(ls.map((l) => `${l.word} ${signed(m[l.id])}`));
/** Assets, or liabilities and equity. Total liabilities and total equity are only sections of the second. */
const isSide = (id: Line): boolean => id === 'bs.assets' || id === 'bs.claims';
/** The lines behind total claims, skipping the two totals in between. */
const claimLines = (m: Moves): LineInfo[] => [...moving('bs.liabilities', m), ...moving('bs.equity', m)];

/** Reasons that hold whenever the line moves that way. `a` is the amount without its sign. */
const USUAL: Record<Line, [up: (a: string) => Rich, down: (a: string) => Rich]> = {
  'cf.da': [(a) => `The cash went out when the asset was bought, so the whole ${a} goes back.`, (a) => `There is ${a} less of it to add back.`],
  'cf.stockComp': [(a) => `The pay was in stock, so no cash left and all ${a} goes back.`, (a) => `There is ${a} less of it to add back.`],
  'cf.writeDowns': [(a) => `Writing something down uses no cash, so the whole ${a} goes back.`, (a) => `There is ${a} less of it to add back.`],
  'cf.deferredTax': [(a) => `The tax really paid is ${a} less than the expense on the income statement, so the difference goes back.`, (a) => `The tax really paid is ${a} more than the expense on the income statement, so the difference comes off.`],
  'cf.gains': [(a) => `The ${a} hurt net income without using operating cash, so it goes back.`, (a) => `The ${a} helped net income without bringing in operating cash, so it comes off.`],
  'cf.receivables': [(a) => `Customers paid ${a} that was already counted as revenue, so cash comes in.`, (a) => `Net income counts ${a} that customers have not paid yet, so it comes off.`],
  'cf.inventory': [(a) => `The goods that went out cost ${a}, and no cash left with them now, so it goes back.`, (a) => `Cash of ${a} is now sitting in goods that have not been sold.`],
  'cf.prepaid': [(a) => `This ${a} of cost was paid for earlier, so no cash leaves now and it goes back.`, (a) => `Cash of ${a} went out before the cost counts, so it comes off.`],
  'cf.payables': [(a) => `Suppliers are waiting for ${a}, so that cash is still here.`, (a) => `Paying suppliers what they were owed uses ${a} of cash.`],
  'cf.accrued': [(a) => `The ${a} is owed and has not been paid, so that cash is still here.`, (a) => `Paying what was owed uses ${a} of cash.`],
  'cf.deferredRevenue': [(a) => `Customers paid ${a} ahead of time, so the cash is in before the revenue.`, (a) => `This ${a} of revenue was paid for earlier, so no cash comes in now and it comes off.`],
  'cf.taxesPayable': [(a) => `The ${a} of tax is owed and has not been paid, so that cash is still here.`, (a) => `Paying the tax bill uses ${a} of cash.`],
  'cf.capex': [(a) => `The company spent ${a} less on things it will use for years.`, (a) => `The company spent ${a} of cash on something it will use for years.`],
  'cf.acquisitions': [(a) => `The company got ${a} of cash back.`, (a) => `The company paid ${a} of cash for it.`],
  'cf.saleProceeds': [(a) => `The buyer paid ${a}, and the whole price belongs under investing.`, (a) => `Selling brought in ${a} less.`],
  'cf.debtIssued': [(a) => `Lenders handed over ${a} of cash.`, (a) => `Lenders handed over ${a} less.`],
  'cf.debtRepaid': [(a) => `The company paid back ${a} less.`, (a) => `Lenders got ${a} of cash back.`],
  'cf.stockIssued': [(a) => `Investors paid ${a} of cash for new shares.`, (a) => `Investors paid ${a} less for new shares.`],
  'cf.buybacks': [(a) => `The company spent ${a} less on its own shares.`, (a) => `The company paid ${a} of cash for its own shares.`],
  'cf.dividends': [(a) => `Shareholders were paid ${a} less.`, (a) => `Shareholders were paid ${a} of cash.`],
  'bs.receivables': [(a) => `Customers owe the company ${a} more.`, (a) => `Customers owe the company ${a} less.`],
  'bs.inventory': [(a) => `There are ${a} more goods on hand, at what they cost.`, (a) => `Goods that cost ${a} are gone.`],
  'bs.prepaid': [(a) => `The company has paid ${a} for something it has not used yet.`, (a) => `The company used up ${a} of what it had paid for in advance.`],
  'bs.ppe': [(a) => `Buildings and equipment are carried at ${a} more.`, (a) => `Buildings and equipment are carried at ${a} less.`],
  'bs.rouAsset': [(a) => `The right to use what it leased goes on the books at ${a}.`, (a) => `The company used up ${a} of its right to the leased property.`],
  'bs.intangibles': [(a) => `Intangible assets are carried at ${a} more.`, (a) => `Intangible assets are carried at ${a} less.`],
  'bs.goodwill': [(a) => `The buyer paid ${a} more than everything it can name is worth, and that is goodwill.`, (a) => `Goodwill is carried at ${a} less.`],
  'bs.investments': [(a) => `The stake in the other company is carried at ${a} more.`, (a) => `The stake in the other company is carried at ${a} less.`],
  'bs.dta': [(a) => `The company will save ${a} of tax later, and that promise is an asset.`, (a) => `The company used up ${a} of the tax savings it had stored.`],
  'bs.dtl': [(a) => `The company put off ${a} of tax that it will pay later.`, (a) => `Another ${a} of the tax it had put off is settled.`],
  'bs.payables': [(a) => `The company owes its suppliers ${a} more.`, (a) => `The company owes its suppliers ${a} less.`],
  'bs.accrued': [(a) => `The company owes ${a} that it has not paid yet.`, (a) => `The ${a} it owed is paid.`],
  'bs.deferredRevenue': [(a) => `The company owes its customers ${a} of goods or work.`, (a) => `The company has delivered ${a} of what it owed its customers.`],
  'bs.taxesPayable': [(a) => `The company owes ${a} of tax that it has not paid yet.`, (a) => `The ${a} of tax it owed is paid.`],
  'bs.revolver': [(a) => `The company drew ${a} on its credit line.`, (a) => `The company paid ${a} back on its credit line.`],
  'bs.debt': [(a) => `The company owes its lenders ${a} more.`, (a) => `The company owes its lenders ${a} less.`],
  'bs.leases': [(a) => `The rent it has promised to pay is worth ${a} today.`, (a) => `The company has paid off ${a} of what it owes on the lease.`],
  'bs.preferred': [(a) => `Preferred holders put in ${a}.`, (a) => `Preferred holders got ${a} back.`],
  'bs.commonStock': [(a) => `Shareholders put in ${a} more.`, (a) => `The ${a} of shares the company bought back comes off what shareholders put in.`],
  'bs.nci': [(a) => `The outside owners’ part of the subsidiary grows by ${a}.`, (a) => `The outside owners’ part of the subsidiary shrinks by ${a}.`],
};

function totalReason(l: LineInfo, m: Moves): Rich {
  const x = m[l.id], ps = l.id === 'bs.claims' ? claimLines(m) : moving(l.id, m), end = l.id === 'bs.claims' ? ', the same as total assets' : '';
  if (l.part === 'is') {
    const phrase = (p: LineInfo) => `${p.word} ${is(p)} ${by(m[p.id])}`;
    if (l.id === 'is.netIncome' && !ps.some((p) => p.id !== 'is.preTax')) return `Pre-tax income is ${by(x)} and tax does not change, so net income is ${by(x)} as well.`;
    if (l.id === 'is.netIncome' && !m['is.preTax']) return `Pre-tax income does not change and ${list(ps.map(phrase))}, so net income is ${by(x)}.`;
    if (l.id === 'is.toCommon') return x === m['is.netIncome'] ? `All of net income belongs to the common shareholders, so this is ${by(x)} too.` : `Once everyone ahead of them has their part, what is left for the common shareholders is ${by(x)}.`;
    if (ps.length === 1) return ps[0].total ? `${l.name} ${is(l)} ${by(x)}, the same as ${ps[0].word}, because nothing in between moves.` : `${l.name} ${is(l)} ${by(x)}, because ${phrase(ps[0])}.`;
    return `${cap(list(ps.map(phrase)))}, so ${l.word} ${is(l)} ${by(x)}.`;
  }
  if (ps.length === 1 && l.id === 'cf.change') return `Only ${ps[0].word} moves, so cash is ${by(x)}.`;
  if (ps.length === 1) return `Only one line moves ${isSide(l.id) ? 'on this side' : 'in this section'}: ${ps[0].word}, ${signed(m[ps[0].id])}${end}.`;
  return `${cap(printed(ps, m))} add up to ${signed(x)}${end}.`;
}

/** Why a line moves, for the lines an event leaves to us. Null when only the event can know. */
export function usualReason(id: Line, m: Moves): Rich | null {
  const l = lineInfo(id), x = m[id];
  if (l.total) return totalReason(l, m);
  if (id === 'cf.netIncome') return `The cash flow statement starts with net income, which is ${by(x)}.`;
  if (id === 'bs.cash') return `The cash flow statement ends at ${signed(x)}, so cash is ${by(x)}.`;
  if (id === 'bs.retained') return x === m['is.toCommon'] ? `Net income ends up here, so retained earnings are ${by(x)}.` : `Payouts to shareholders come straight out of retained earnings, which are ${by(x)}.`;
  const words = USUAL[id];
  return words ? words[x > 0 ? 0 : 1]($(Math.abs(x))) : null;
}

/** Why a line does not move. Each says only what follows from this one line staying put, because anything else may be moving: interest can be paid while nothing is repaid. In a story told in stages a line can go up and come back down, so these say where it ends. */
const STILL: Record<Line, Rich> = {
  'is.revenue': 'Nothing new was delivered to a customer, so there is no new revenue.',
  'is.cogs': 'No cost of goods or services is charged in this step, so cost of goods sold stays where it was.',
  'is.sga': 'This is not a running cost of the office or the sales team, so SG&A stays where it was.',
  'is.rd': 'No research was paid for, so R&D stays where it was.',
  'is.stockComp': 'Nobody earned stock as pay here.',
  'is.depreciation': 'No cost of buildings or equipment is being spread over time in this step.',
  'is.amortization': 'No intangible asset is being spread over time in this step.',
  'is.writeDowns': 'Nothing is written down in this step.',
  'is.interestExpense': 'No extra interest is charged in this step.',
  'is.interestIncome': 'The company earns no extra interest in this step.',
  'is.otherIncome': 'The company did not sell or settle anything for more or less than it was on its books for, so there is no gain or loss.',
  'is.toNci': 'No outside owners have a share in this.',
  'is.taxCurrent': 'Taxable income does not change, so this year’s tax bill does not either.',
  'is.taxDeferred': 'The tax put off to other years is the same as before.',
  'cf.netIncome': 'Net income does not change.',
  'cf.da': 'Depreciation and amortization do not change, so there is nothing extra to add back.',
  'cf.stockComp': 'No employee was paid in stock, so there is nothing to add back.',
  'cf.writeDowns': 'There is no write-down on the income statement, so there is nothing to add back.',
  'cf.deferredTax': 'Deferred tax does not change, so there is nothing to adjust.',
  'cf.gains': 'There is no gain or loss to take back out.',
  'cf.receivables': 'What customers owe has not changed through selling or collecting.',
  'cf.inventory': 'The goods on hand have not changed through buying, making or selling.',
  'cf.prepaid': 'Costs paid ahead of time, such as rent and insurance, have not changed.',
  'cf.payables': 'What the company owes its suppliers has not changed.',
  'cf.accrued': 'What the company owes staff and others for past costs has not changed. Suppliers and taxes have their own lines.',
  'cf.deferredRevenue': 'What customers have paid for and not yet received has not changed.',
  'cf.taxesPayable': 'No extra tax is left owing, so there is nothing to adjust.',
  'cf.capex': 'No cash went into buildings or equipment.',
  'cf.acquisitions': 'No cash went into buying a company or a stake in one.',
  'cf.saleProceeds': 'No cash came in from selling a long-lived asset.',
  'cf.debtIssued': 'No cash came in from lenders.',
  'cf.debtRepaid': 'No borrowed money was paid back.',
  'cf.stockIssued': 'Nobody paid cash for new shares.',
  'cf.buybacks': 'The company did not spend cash on its own shares.',
  'cf.dividends': 'The company paid no dividend.',
  'bs.cash': 'The cash flow statement ends at zero, so cash does not change.',
  'bs.receivables': 'Customers owe the same as before.',
  'bs.inventory': 'The goods on hand are the same as before.',
  'bs.prepaid': 'Costs paid ahead of time, such as rent and insurance, are the same as before.',
  'bs.ppe': 'Buildings and equipment are carried at the same amount as before.',
  'bs.rouAsset': 'The right to use leased property is carried at the same amount as before.',
  'bs.intangibles': 'Patents, customer lists and software are carried at the same amount as before.',
  'bs.goodwill': 'Goodwill moves only when control of a company is bought or sold, or when the goodwill is written down.',
  'bs.investments': 'The stakes the company holds without control are carried at the same amount.',
  'bs.dta': 'The tax savings stored for later years are the same as before.',
  'bs.dtl': 'The tax put off to later years is the same as before.',
  'bs.payables': 'The company owes its suppliers the same as before.',
  'bs.accrued': 'What the company owes staff and others for past costs is the same as before. Suppliers and taxes have their own lines.',
  'bs.deferredRevenue': 'What customers have paid for and not yet received is the same as before.',
  'bs.taxesPayable': 'No extra tax is left owing at the end of the period.',
  'bs.revolver': 'What the company owes on its credit line is the same as before.',
  'bs.debt': 'What the company owes on its loans and bonds is the same as before.',
  'bs.leases': 'What the company owes on leases is the same as before.',
  'bs.preferred': 'No preferred stock was sold or taken back.',
  'bs.commonStock': 'The company did not sell, hand out or buy back any of its own shares.',
  'bs.retained': 'Net income does not change and nothing was declared as a dividend.',
  'bs.nci': 'What outside owners hold in subsidiaries has not changed.',
};

/** US rules put gains and losses on selling assets inside operating income when a company shows that line. Ours sit below EBIT, so EBITDA and EBIT stay about the business. */
export const BELOW_EBIT = 'Our statements keep it below EBIT. Companies that report operating income count it there, and analysts take it back out.';
/** Why buying a whole company is not capital spending, even when it comes with equipment. */
export const INSIDE_THE_PRICE = 'The equipment came with the company, so it is inside the price, under acquisitions.';
/** A total with nothing moving behind it. */
const EMPTY: Record<Line, Rich> = {
  'cf.cfo': 'No operating cash moves.',
  'cf.cfi': 'No long-lived asset or company was bought or sold for cash.',
  'cf.cff': 'No cash was borrowed, repaid, raised from shareholders or paid out to them.',
  'cf.change': 'No section changes in total, so cash does not change.',
};

/** Why a line stays put: for the decoys and the totals that come out at zero. */
export function stillReason(id: Line, m: Moves): Rich {
  const l = lineInfo(id);
  if (id === 'cf.capex' && at(m, 'cf.acquisitions') < 0 && at(m, 'bs.ppe') > 0) return INSIDE_THE_PRICE;
  if (!l.total) return STILL[id] ?? 'Nothing happens on this line.';
  const ps = id === 'bs.claims' ? claimLines(m) : moving(id, m);
  if (ps.length > 1) return l.part === 'is' ? `The changes above it cancel out: ${list(ps.map((p) => `${p.word} ${is(p)} ${by(m[p.id])}`))}.` : `${cap(printed(ps, m))} cancel out.`;
  if (l.part === 'is') return id === 'is.netIncome' ? (Math.abs(at(m, 'is.toCommon') - at(m, 'is.netIncome')) > 1e-9 ? 'Net income does not change. Income left for common shareholders does, because the preferred dividend comes off below net income.' : 'Nothing on the income statement changes, so neither does net income.') : `Nothing above ${l.word} changes.`;
  return EMPTY[id] ?? (isSide(id) ? 'Nothing on this side moves.' : 'Nothing in this section moves.');
}

/** "Net income falls by $7.5m, cash rises by $2.5m, and both sides fall by $7.5m." */
export function summaryOf(m: Moves): Rich {
  if (!Object.keys(m).length) return 'Nothing moves on any of the three statements.';
  const does = (x: number, still: string, s = 's') => (x > 0 ? `rise${s} by ${$(x)}` : x < 0 ? `fall${s} by ${$(-x)}` : still);
  const ni = at(m, 'is.netIncome'), cash = at(m, 'bs.cash'), assets = at(m, 'bs.assets');
  const sides = assets ? `both sides ${does(assets, '', '')}` : 'total assets stay the same';
  if (!ni && !cash) return assets ? `Net income and cash do not change, and ${sides}.` : 'Net income, cash and total assets all stay the same.';
  return `Net income ${does(ni, 'does not change')}, cash ${does(cash, 'does not change')}, and ${sides}.`;
}

/** The biggest few, in statement order, so that a long list can still be said out loud. */
function shortList(ls: LineInfo[], m: Moves, most = 4): string {
  if (ls.length <= most) return printed(ls, m);
  const big = new Set([...ls].sort((a, b) => Math.abs(m[b.id]) - Math.abs(m[a.id])).slice(0, most - 1));
  return `${ls.filter((l) => big.has(l)).map((l) => `${l.word} ${signed(m[l.id])}`).join(', ')}, and ${ls.length - big.size} smaller lines`;
}

function profitWords(m: Moves): string {
  const pre = at(m, 'is.preTax'), ni = at(m, 'is.netIncome'), common = at(m, 'is.toCommon');
  if (pre || ni) return ni === pre ? `net income is ${by(ni)}, with no change in tax` : `pre-tax income is ${by(pre)}, and after tax net income is ${by(ni)}`;
  if (common) return `net income does not change, and the part left for common shareholders is ${by(common)}`;
  return Object.keys(m).some((id) => id.startsWith('is.')) ? 'the changes on the income statement cancel out, and net income stays the same' : 'nothing changes on the income statement';
}

/** A plain walk in order, for changes that have no words of their own: several steps added together. */
export function tell(m: Moves): Rich {
  if (!Object.keys(m).length) return 'Taken together, nothing changes on any of the three statements. The income statement ends where it started, no cash moves in total on the cash flow statement, and every line on the balance sheet is back where it was, so both sides still match.';
  const assets = at(m, 'bs.assets'), first = `Taken together, ${profitWords(m)}.`;
  const cash = moving('cf.change', m);
  const second = cash.length ? `On the cash flow statement, ${list(cash.map((l) => `${l.word} is ${by(m[l.id])}`))}, so cash is ${by(at(m, 'bs.cash'))}.` : 'On the cash flow statement, no section changes in total, so cash is unchanged.';
  const left = LINES.filter((l) => l.into === 'bs.assets' && m[l.id]), right = claimLines(m);
  const third = left.length ? `On the balance sheet, the asset side has ${shortList(left, m)}, so total assets are ${by(assets)}.` : 'On the balance sheet, no asset ends up different.';
  const fourth = right.length ? `The other side has ${shortList(right, m)}, and it balances.` : 'The other side does not move, and it balances.';
  return [first, second, third, fourth].join(' ');
}
