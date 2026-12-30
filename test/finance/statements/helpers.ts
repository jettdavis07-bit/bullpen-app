/** Shared by the accounting tests: numbers to try, statements worked out a second way, a company to put events through, and a reader that checks sentences against the numbers. */
import type { Values, EventKind } from '~/finance/events';
import type { Walk } from '~/finance/walk';
import type { BalanceSheet, CashFlow, IncomeStatement, Year } from '~/finance/types';
import { roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { text } from '~/core/rich';

/** The starting values, every corner of the dials, and a spread of points in between. */
export function spread(e: EventKind, draws = 40): Values[] {
  const corners = e.inputs.reduce<Values[]>((all, d) => all.flatMap((v) => [{ ...v, [d.id]: d.min }, { ...v, [d.id]: d.max }]), [{}]);
  const rng = new Rng(`spread/${e.id}`);
  const between = Array.from({ length: draws }, () => Object.fromEntries(e.inputs.map((d) => [d.id, rng.step(d.min, d.max, d.step)])));
  return [Object.fromEntries(e.inputs.map((d) => [d.id, d.value])), ...corners, ...between];
}

/** The three statements added up straight from the definitions in `types.ts`, without the engine's own table of lines. */
export interface Three { is: IncomeStatement; cf: CashFlow; bs: BalanceSheet }
export function three(moves: Record<string, number>, preferred = 0): Three {
  const m = (id: string) => moves[id] ?? 0;
  const is: IncomeStatement = {
    revenue: m('is.revenue'), cogs: m('is.cogs'), grossProfit: 0, sga: m('is.sga'), rd: m('is.rd'), stockComp: m('is.stockComp'), ebitda: 0,
    depreciation: m('is.depreciation'), amortization: m('is.amortization'), writeDowns: m('is.writeDowns'), ebit: 0,
    interestExpense: m('is.interestExpense'), interestIncome: m('is.interestIncome'), otherIncome: m('is.otherIncome'), preTax: 0,
    taxCurrent: m('is.taxCurrent'), taxDeferred: m('is.taxDeferred'), netIncome: 0, toNci: m('is.toNci'), toCommon: 0,
  };
  is.grossProfit = is.revenue - is.cogs;
  is.ebitda = is.grossProfit - is.sga - is.rd - is.stockComp;
  is.ebit = is.ebitda - is.depreciation - is.amortization - is.writeDowns;
  is.preTax = is.ebit - is.interestExpense + is.interestIncome + is.otherIncome;
  is.netIncome = is.preTax - is.taxCurrent - is.taxDeferred;
  is.toCommon = is.netIncome - is.toNci - preferred;
  const cf: CashFlow = {
    netIncome: m('cf.netIncome'), da: m('cf.da'), stockComp: m('cf.stockComp'), writeDowns: m('cf.writeDowns'), deferredTax: m('cf.deferredTax'), gains: m('cf.gains'),
    receivables: m('cf.receivables'), inventory: m('cf.inventory'), prepaid: m('cf.prepaid'), payables: m('cf.payables'), accrued: m('cf.accrued'), deferredRevenue: m('cf.deferredRevenue'), taxesPayable: m('cf.taxesPayable'), cfo: 0,
    capex: m('cf.capex'), acquisitions: m('cf.acquisitions'), saleProceeds: m('cf.saleProceeds'), cfi: 0,
    debtIssued: m('cf.debtIssued'), debtRepaid: m('cf.debtRepaid'), stockIssued: m('cf.stockIssued'), buybacks: m('cf.buybacks'), dividends: m('cf.dividends'), cff: 0, change: 0,
  };
  cf.cfo = cf.netIncome + cf.da + cf.stockComp + cf.writeDowns + cf.deferredTax + cf.gains + cf.receivables + cf.inventory + cf.prepaid + cf.payables + cf.accrued + cf.deferredRevenue + cf.taxesPayable;
  cf.cfi = cf.capex + cf.acquisitions + cf.saleProceeds;
  cf.cff = cf.debtIssued + cf.debtRepaid + cf.stockIssued + cf.buybacks + cf.dividends;
  cf.change = cf.cfo + cf.cfi + cf.cff;
  const bs: BalanceSheet = {
    cash: m('bs.cash'), receivables: m('bs.receivables'), inventory: m('bs.inventory'), prepaid: m('bs.prepaid'), ppe: m('bs.ppe'), rouAsset: m('bs.rouAsset'), intangibles: m('bs.intangibles'), goodwill: m('bs.goodwill'), investments: m('bs.investments'), dta: m('bs.dta'), assets: 0,
    payables: m('bs.payables'), accrued: m('bs.accrued'), deferredRevenue: m('bs.deferredRevenue'), taxesPayable: m('bs.taxesPayable'), revolver: m('bs.revolver'), debt: m('bs.debt'), leases: m('bs.leases'), dtl: m('bs.dtl'), liabilities: 0,
    preferred: m('bs.preferred'), commonStock: m('bs.commonStock'), retained: m('bs.retained'), nci: m('bs.nci'), equity: 0, claims: 0,
  };
  bs.assets = bs.cash + bs.receivables + bs.inventory + bs.prepaid + bs.ppe + bs.rouAsset + bs.intangibles + bs.goodwill + bs.investments + bs.dta;
  bs.liabilities = bs.payables + bs.accrued + bs.deferredRevenue + bs.taxesPayable + bs.revolver + bs.debt + bs.leases + bs.dtl;
  bs.equity = bs.preferred + bs.commonStock + bs.retained + bs.nci;
  bs.claims = bs.liabilities + bs.equity;
  return { is, cf, bs };
}

/** Two years of an ordinary company, tied by hand. Every line is in use, so a mistake on any of them shows. */
export const BEFORE: Year = {
  label: '2024',
  is: { revenue: 900, cogs: 545, grossProfit: 355, sga: 140, rd: 35, stockComp: 8, ebitda: 172, depreciation: 45, amortization: 15, writeDowns: 0, ebit: 112, interestExpense: 27, interestIncome: 1, otherIncome: 0, preTax: 86, taxCurrent: 20, taxDeferred: 1.5, netIncome: 64.5, toNci: 2, toCommon: 58.5 },
  cf: { netIncome: 64.5, da: 60, stockComp: 8, writeDowns: 0, deferredTax: 1.5, gains: 0, receivables: -10, inventory: -5, prepaid: -1, payables: 4, accrued: 2, deferredRevenue: 3, taxesPayable: 1, cfo: 128, capex: -80, acquisitions: 0, saleProceeds: 0, cfi: -80, debtIssued: 20, debtRepaid: -40, stockIssued: 0, buybacks: -10, dividends: -20, cff: -50, change: -2 },
  bs: { cash: 100, receivables: 120, inventory: 80, prepaid: 15, ppe: 400, rouAsset: 60, intangibles: 90, goodwill: 200, investments: 30, dta: 10, assets: 1105, payables: 70, accrued: 40, deferredRevenue: 25, taxesPayable: 8, revolver: 20, debt: 350, leases: 62, dtl: 35, liabilities: 610, preferred: 50, commonStock: 200, retained: 225, nci: 20, equity: 495, claims: 1105 },
};
/** In 2025 it bought equipment for $90m and a stake for $20m, sold a building on the books at $10m for $16m, wrote off $5m of equipment, and paid $24m of dividends, $4m of them on preferred stock. */
export const YEAR: Year = {
  label: '2025',
  is: { revenue: 1000, cogs: 600, grossProfit: 400, sga: 150, rd: 40, stockComp: 10, ebitda: 200, depreciation: 50, amortization: 15, writeDowns: 5, ebit: 130, interestExpense: 28, interestIncome: 2, otherIncome: 6, preTax: 110, taxCurrent: 24, taxDeferred: 3.5, netIncome: 82.5, toNci: 2.5, toCommon: 76 },
  cf: { netIncome: 82.5, da: 65, stockComp: 10, writeDowns: 5, deferredTax: 3.5, gains: -6, receivables: -12, inventory: -8, prepaid: -1, payables: 6, accrued: 3, deferredRevenue: 4, taxesPayable: 2, cfo: 154, capex: -90, acquisitions: -20, saleProceeds: 16, cfi: -94, debtIssued: 50, debtRepaid: -65, stockIssued: 5, buybacks: -15, dividends: -24, cff: -49, change: 11 },
  bs: { cash: 111, receivables: 132, inventory: 88, prepaid: 16, ppe: 425, rouAsset: 55, intangibles: 75, goodwill: 200, investments: 50, dta: 10, assets: 1162, payables: 76, accrued: 43, deferredRevenue: 29, taxesPayable: 10, revolver: 10, debt: 345, leases: 57, dtl: 38.5, liabilities: 608.5, preferred: 50, commonStock: 200, retained: 281, nci: 22.5, equity: 553.5, claims: 1162 },
};

// ------------------------------------------------------------------------------------------------ sentences against numbers

const NAMES: Record<string, string> = {
  'net income to common shareholders': 'is.toCommon', 'net income': 'is.netIncome', 'pre-tax income': 'is.preTax', 'gross profit': 'is.grossProfit', EBITDA: 'is.ebitda', EBIT: 'is.ebit',
  revenue: 'is.revenue', 'cost of goods sold': 'is.cogs', 'SG&A': 'is.sga', 'R&D': 'is.rd', interest: 'is.interestExpense', 'interest expense': 'is.interestExpense', amortization: 'is.amortization', depreciation: 'is.depreciation',
  'stock-based compensation': 'is.stockComp', 'other income': 'is.otherIncome', 'tax expense': 'tax', tax: 'tax', 'current tax': 'is.taxCurrent', 'the tax bill': 'is.taxCurrent', 'deferred tax': 'is.taxDeferred', 'deferred tax expense': 'is.taxDeferred',
  'cash from operations': 'cf.cfo', operations: 'cf.cfo', 'cash from investing': 'cf.cfi', 'cash from financing': 'cf.cff',
  cash: 'bs.cash', receivables: 'bs.receivables', inventory: 'bs.inventory', 'prepaid expenses': 'bs.prepaid', 'PP&E': 'bs.ppe', equipment: 'bs.ppe', 'the right-of-use asset': 'bs.rouAsset', 'intangible assets': 'bs.intangibles', goodwill: 'bs.goodwill',
  investments: 'bs.investments', 'the investment': 'bs.investments', 'the deferred tax asset': 'bs.dta', payables: 'bs.payables', 'accounts payable': 'bs.payables', 'accrued expenses': 'bs.accrued', 'dividends payable': 'bs.accrued', 'the earnout liability': 'bs.accrued',
  'deferred revenue': 'bs.deferredRevenue', 'taxes payable': 'bs.taxesPayable', 'the revolver': 'bs.revolver', debt: 'bs.debt', 'the lease liability': 'bs.leases', 'the deferred tax liability': 'bs.dtl', 'preferred stock': 'bs.preferred', 'common stock': 'bs.commonStock',
  'common stock and paid-in capital': 'bs.commonStock', 'retained earnings': 'bs.retained', 'noncontrolling interest': 'bs.nci', equity: 'bs.equity', 'both sides': 'bs.assets', assets: 'bs.assets', 'total assets': 'bs.assets', 'total liabilities': 'bs.liabilities', 'liabilities and equity': 'bs.claims',
};
const some = Object.keys(NAMES).sort((x, y) => y.length - x.length).join('|');
/** One name, or two with a plural verb: "cash and retained earnings are both". */
const who = `(?<![\\w-]|other )(?:(${some}) and (?=[^.]{1,40} (?:are|do) ))?(${some})`;
const MOVED = new RegExp(`${who}(?: too| again| itself| really)? (?:is|are)(?: now| both| each| also)? (?:(up|down)(?: by)?(?: the full| another| all| only)? \\$([\\d,.]*\\d)m|(unchanged))`, 'gi');
const RISES = new RegExp(`(?<![\\w-])(${some}) (rise|rises|fall|falls) by \\$([\\d,.]*\\d)m`, 'gi');
const STILL = new RegExp(`${who} (?:does|do) not (?:move|change)`, 'gi');

/** Every "cash is up $2.5m", "PP&E and debt are both down $4m", "EBITDA does not move" in a sentence that the numbers do not back up. */
export function falseClaims(src: string, w: Pick<Walk, 'moves' | 'tax'>): string[] {
  const s = text(src), out: string[] = [];
  const key = (name: string) => NAMES[Object.keys(NAMES).find((n) => n.toLowerCase() === name.toLowerCase())!];
  const of = (name: string) => (key(name) === 'tax' ? w.tax : w.moves[key(name)] ?? 0);
  const amounts = (x: number) => [1, 2, 3].map((d) => roundTo(Math.abs(x), d));
  const right = (name: string, dir: number, amount: number) => { const x = of(name); return Math.sign(x) === dir && amounts(x).some((a) => Math.abs(a - amount) < 1e-9); };
  for (const m of s.matchAll(MOVED)) for (const name of [m[1], m[2]]) {
    if (!name) continue;
    const ok = m[5] ? of(name) === 0 : right(name, m[3] === 'up' ? 1 : -1, Number(m[4].replace(/,/g, '')));
    if (!ok) out.push(`"${m[0]}", but ${name} moves by ${of(name)}`);
  }
  for (const m of s.matchAll(RISES)) if (!right(m[1], m[2].startsWith('rise') ? 1 : -1, Number(m[3].replace(/,/g, '')))) out.push(`"${m[0]}", but it moves by ${of(m[1])}`);
  for (const m of s.matchAll(STILL)) for (const name of [m[1], m[2]]) if (name && of(name) !== 0) out.push(`"${m[0]}", but ${name} moves by ${of(name)}`);
  if (/the income statement (?:does not (?:move|change)|is not touched)|nothing (?:happens|changes) on the income statement/i.test(s) && Object.keys(w.moves).some((id) => id.startsWith('is.'))) out.push('says the income statement stays put, and it moves');
  if (/the cash flow statement (?:is|stays) empty|nothing shows on the cash flow statement|no cash moves/i.test(s) && w.moves['bs.cash']) out.push('says no cash moves, and it does');
  return out;
}
/** How many of those claims a text makes, so a test can tell that the reader is reading. */
export const claimsIn = (src: string): number => [...text(src).matchAll(MOVED), ...text(src).matchAll(RISES), ...text(src).matchAll(STILL)].length;

type Of = (id: string) => number;
const any = (...ids: string[]) => (m: Of): boolean => ids.some((id) => m(id) !== 0);
/** What a sentence says did not happen, and the moves that show it did. */
const DENIED: [said: RegExp, happened: (m: Of) => boolean][] = [
  [/no cash (?:moves|moved|has moved)/i, any('cf.cfo', 'cf.capex', 'cf.acquisitions', 'cf.saleProceeds', 'cf.debtIssued', 'cf.debtRepaid', 'cf.stockIssued', 'cf.buybacks', 'cf.dividends')],
  [/no cash (?:came|comes) in from lenders/i, any('cf.debtIssued')],
  [/(?:none|no cash) went (?:back )?to (?:them|lenders)/i, any('cf.debtRepaid', 'cf.buybacks', 'cf.dividends', 'is.interestExpense')],
  [/no cash was paid out to shareholders/i, any('cf.buybacks', 'cf.dividends')],
  [/no cash went into buildings or equipment/i, (m) => m('cf.capex') !== 0 || (m('cf.acquisitions') < 0 && m('bs.ppe') > 0)],
  [/no cash went into goods/i, (m) => m('bs.inventory') > 0 || m('bs.payables') < 0],
  [/nothing was bought or sold/i, (m) => any('cf.capex', 'cf.acquisitions', 'cf.saleProceeds')(m) || m('bs.goodwill') > 0 || m('bs.ppe') > 0],
  [/nothing was written down/i, any('is.writeDowns', 'bs.dta')],
  [/no more of the equipment’s cost|no cost of buildings or equipment is charged/i, (m) => m('is.depreciation') !== 0 || (m('is.writeDowns') !== 0 && m('bs.ppe') < 0)],
  [/no (?:unpaid|everyday) bill/i, any('bs.payables', 'bs.accrued', 'bs.taxesPayable')],
  [/no shares were/i, any('bs.commonStock', 'bs.preferred', 'bs.investments')],
  [/nobody was paid in stock/i, any('bs.commonStock')],
  [/owes its lenders the same/i, any('bs.debt', 'bs.revolver')],
  [/tax paid and the tax expense are the same/i, any('cf.taxesPayable', 'cf.deferredTax')],
];
/** Every "no cash moved" or "nothing was bought" that the numbers contradict. */
export function falseDenials(src: string, moves: Walk['moves']): string[] {
  const s = text(src);
  return DENIED.filter(([said, happened]) => said.test(s) && happened((id) => moves[id] ?? 0)).map(() => `it did happen: ${s}`);
}
