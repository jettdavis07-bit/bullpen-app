/** The bookkeeping under every event: what debits and credits turn into, how tax is worked out, and the entries it refuses. */
import { describe, expect, it } from 'vitest';
import { account, ACCOUNTS, lineInfo, LINES, partsOf } from '~/finance/accounts';
import { addWalks, cr, dr, settle, walkOf, type Entry } from '~/finance/walk';
import { YEAR } from './helpers';

const moves = (e: Entry) => settle(e).moves;
const balance = (e: Entry) => settle(e).ledger.reduce((a, p) => a + p.amount, 0);

describe('the chart of accounts', () => {
  it('has a line for every field of the three statements, in the order they are read', () => {
    for (const part of ['is', 'cf', 'bs'] as const) expect(LINES.filter((l) => l.part === part).map((l) => l.field)).toEqual(Object.keys(YEAR[part]));
    expect(new Set(LINES.map((l) => l.id)).size).toBe(LINES.length);
  });
  it('uses the names people see on real statements', () => {
    expect(['bs.receivables', 'bs.ppe', 'bs.retained', 'is.sga', 'cf.cfo', 'bs.assets'].map((id) => lineInfo(id).name)).toEqual(['Accounts receivable', 'PP&E', 'Retained earnings', 'SG&A', 'Cash from operations', 'Total assets']);
    expect(() => lineInfo('bs.stuff')).toThrow(/bs\.stuff/);
  });
  it('knows which side makes each account bigger: debits for assets and costs, credits for liabilities, equity and income', () => {
    const debit = ['cogs', 'sga', 'rd', 'stockComp', 'depreciation', 'amortization', 'writeDowns', 'interestExpense', 'taxCurrent', 'taxDeferred', 'cash', 'receivables', 'inventory', 'prepaid', 'ppe', 'rouAsset', 'intangibles', 'goodwill', 'investments', 'dta'];
    const credit = ['revenue', 'interestIncome', 'otherIncome', 'payables', 'accrued', 'deferredRevenue', 'taxesPayable', 'revolver', 'debt', 'leases', 'dtl', 'preferred', 'commonStock', 'retained', 'nci'];
    expect(ACCOUNTS.filter((a) => a.side === 'debit').map((a) => a.id)).toEqual(debit);
    expect(ACCOUNTS.filter((a) => a.side === 'credit').map((a) => a.id)).toEqual(credit);
    expect(account('ppe').name).toBe('PP&E');
  });
  it('adds every line into one total, down to net income, the change in cash and the two sides', () => {
    const ends = LINES.filter((l) => !l.into).map((l) => l.id);
    expect(ends).toEqual(['is.toCommon', 'cf.change', 'bs.assets', 'bs.claims']);
    for (const l of LINES) if (l.total) expect(partsOf(l.id).length, l.id).toBeGreaterThan(0);
  });
});

describe('an entry', () => {
  it('has to balance', () => {
    expect(() => settle({ postings: [dr('sga', 10), cr('cash', 9)] })).toThrow('This entry does not balance: debits are $10m and credits are $9m');
    expect(() => settle({ postings: [dr('sga', NaN), cr('cash', 9)] })).toThrow(/no amount/);
  });
  it('has to say where cash goes when that is not obvious', () => {
    expect(() => settle({ postings: [dr('ppe', 10), cr('cash', 10)] })).toThrow('Say where a change in PP&E shows up on the cash flow statement');
    expect(moves({ postings: [dr('ppe', 10, 'capex'), cr('cash', 10)] })).toMatchObject({ 'cf.capex': -10, 'cf.cfi': -10, 'bs.cash': -10, 'bs.ppe': 10 });
  });
  it('may only call a posting "no cash" when the other side is no cash too', () => {
    expect(() => settle({ postings: [dr('ppe', 30, 'none'), cr('cash', 30)] })).toThrow(/no cash leave -?\$30m unexplained/);
    expect(moves({ postings: [dr('ppe', 30, 'none'), cr('payables', 30, 'none')] })).toEqual({ 'bs.ppe': 30, 'bs.assets': 30, 'bs.payables': 30, 'bs.liabilities': 30, 'bs.claims': 30 });
  });
  it('finds the working capital lines by itself', () => {
    const m = moves({ postings: [dr('inventory', 50), cr('payables', 30), cr('cash', 20)] });
    expect(m).toEqual({ 'cf.inventory': -50, 'cf.payables': 30, 'cf.cfo': -20, 'cf.change': -20, 'bs.cash': -20, 'bs.inventory': 50, 'bs.assets': 30, 'bs.payables': 30, 'bs.liabilities': 30, 'bs.claims': 30 });
  });
  it('takes a gain out of operations and shows the whole price under investing', () => {
    const m = moves({ postings: [dr('cash', 100), cr('ppe', 60, 'saleProceeds'), cr('otherIncome', 40, { off: 'gains', on: 'saleProceeds' })], tax: 0.25 });
    expect(m).toMatchObject({ 'cf.netIncome': 30, 'cf.gains': -40, 'cf.cfo': -10, 'cf.saleProceeds': 100, 'cf.change': 90, 'bs.cash': 90 });
  });
  it('leaves no trace of binary noise', () => {
    const m = moves({ postings: [dr('sga', 0.1), dr('rd', 0.2), cr('cash', 0.1 + 0.2)], tax: 0.1 });
    expect(m['is.preTax']).toBe(-0.3);
    expect(m['bs.cash']).toBe(-0.27);
  });
  it('does nothing when it is empty', () => {
    expect(moves({ postings: [], tax: 0.25 })).toEqual({});
    expect(moves({ postings: [dr('sga', 0), cr('cash', 0)], tax: 0.25 })).toEqual({});
  });
});

describe('tax', () => {
  const cost = [dr('sga', 40), cr('cash', 40)];
  it('is paid now in cash on the whole change in profit when all it has is a rate', () => {
    const e: Entry = { postings: cost, tax: 0.25 };
    expect(moves(e)).toMatchObject({ 'is.preTax': -40, 'is.taxCurrent': -10, 'is.netIncome': -30, 'bs.cash': -30 });
    expect(settle(e).ledger.slice(2)).toEqual([dr('taxCurrent', -10), cr('cash', -10)]);
    expect(balance(e)).toBe(0);
  });
  it('is nothing without a rule', () => {
    const m = moves({ postings: cost });
    expect(m['is.taxCurrent']).toBeUndefined();
    expect(m['is.netIncome']).toBe(-40);
  });
  it('never comes back on a cost the tax return ignores for good', () => {
    const m = moves({ postings: cost, tax: { rate: 0.25, taxable: 0 } });
    expect(m).toMatchObject({ 'is.preTax': -40, 'is.netIncome': -40, 'bs.cash': -40 });
    expect(m['is.taxDeferred']).toBeUndefined();
  });
  it('waits in a deferred tax asset when the tax return takes the cost later', () => {
    const e: Entry = { postings: [dr('sga', 40), cr('accrued', 40)], tax: { rate: 0.25, taxable: 0, gap: 'dta' } };
    expect(moves(e)).toMatchObject({ 'is.taxDeferred': -10, 'is.netIncome': -30, 'cf.deferredTax': -10, 'cf.accrued': 40, 'bs.dta': 10, 'bs.accrued': 40 });
    expect(moves(e)['bs.cash']).toBeUndefined();
    expect(balance(e)).toBe(0);
  });
  it('waits in a deferred tax liability when the tax return takes the cost sooner', () => {
    const m = moves({ postings: [dr('depreciation', 20), cr('ppe', 20, 'da')], tax: { rate: 0.25, taxable: -100, gap: 'dtl' } });
    expect(m).toMatchObject({ 'is.taxCurrent': -25, 'is.taxDeferred': 20, 'is.netIncome': -15, 'cf.deferredTax': 20, 'bs.dtl': 20, 'bs.cash': 25 });
  });
  it('sits in taxes payable while it is owed', () => {
    const m = moves({ postings: [dr('cash', 40), cr('revenue', 40)], tax: { rate: 0.25, owed: true } });
    expect(m).toMatchObject({ 'is.taxCurrent': 10, 'cf.taxesPayable': 10, 'bs.taxesPayable': 10, 'bs.cash': 40, 'is.netIncome': 30 });
  });
  it('can be posted by hand, and is not taxed again', () => {
    const m = moves({ postings: [dr('taxDeferred', 10), cr('dta', 10)], tax: 0.25 });
    expect(m).toMatchObject({ 'is.taxDeferred': 10, 'is.netIncome': -10, 'cf.deferredTax': 10, 'bs.dta': -10, 'bs.retained': -10 });
    expect(m['is.preTax']).toBeUndefined();
    expect(m['is.taxCurrent']).toBeUndefined();
    expect(m['bs.cash']).toBeUndefined();
  });
});

describe('who gets the profit', () => {
  it('splits it with the outside owners of a subsidiary', () => {
    expect(moves({ postings: [dr('cash', 100), cr('revenue', 100)], tax: 0.25, outside: 0.2 })).toMatchObject({ 'is.netIncome': 75, 'is.toNci': 15, 'is.toCommon': 60, 'bs.nci': 15, 'bs.retained': 60, 'bs.equity': 75 });
  });
  it('takes preferred dividends off what common shareholders earn, and leaves net income alone', () => {
    const m = moves({ postings: [dr('retained', 8, 'dividends'), cr('cash', 8)], preferredDividend: 8 });
    expect(m).toMatchObject({ 'is.toCommon': -8, 'cf.dividends': -8, 'bs.retained': -8 });
    expect(m['is.netIncome']).toBeUndefined();
  });
});

describe('a walk', () => {
  const rent: Entry = { postings: [dr('sga', 10), cr('cash', 10)], tax: 0.25 };
  const say = 'Rent goes up.';
  it('gives a reason for every line that moves', () => {
    const w = walkOf(rent, { why: { 'is.sga': 'The rent is $10m higher.' }, say });
    expect(Object.keys(w.why)).toEqual(Object.keys(w.moves));
    expect(w.why).toMatchObject({
      'is.sga': 'The rent is $10m higher.',
      'is.taxCurrent': 'Pre-tax income is down $10m, so at a 25% rate the tax bill is down $2.5m.',
      'is.netIncome': 'Pre-tax income is down $10m and current tax is down $2.5m, so net income is down $7.5m.',
      'bs.retained': 'Net income ends up here, so retained earnings are down $7.5m.',
    });
    expect(w).toMatchObject({ tax: -2.5, say, summary: 'Net income falls by $7.5m, cash falls by $7.5m, and both sides fall by $7.5m.' });
  });
  it('will not guess why revenue or a cost moved', () => {
    expect(() => walkOf(rent, { say })).toThrow('SG&A moves and nobody says why');
  });
  it('drops a reason for a line that stays put, and refuses one for a line that does not exist', () => {
    const why = { 'is.sga': 'The rent is $10m higher.', 'bs.debt': 'Never shown.' };
    expect(walkOf(rent, { why, say }).why['bs.debt']).toBeUndefined();
    expect(() => walkOf(rent, { why: { ...why, 'bs.rent': 'No such line.' }, say })).toThrow('There is no line called "bs.rent"');
  });
});

describe('several walks as one', () => {
  const buys = walkOf({ postings: [dr('inventory', 100), cr('cash', 100)] }, { say: 'Buys.' });
  const sells = (goods: number) => walkOf({ postings: [dr('cash', 90), cr('revenue', 90), dr('cogs', goods), cr('inventory', goods)] }, { why: { 'is.revenue': 'A sale of $90m.', 'is.cogs': 'The goods.' }, say: 'Sells.' });
  it('adds the lines and drops the ones that cancel', () => {
    const w = addWalks(buys, sells(60));
    expect(w.moves).toMatchObject({ 'is.revenue': 90, 'is.cogs': 60, 'is.netIncome': 30, 'cf.inventory': -40, 'bs.cash': -10, 'bs.inventory': 40, 'bs.assets': 30, 'bs.claims': 30 });
    expect(addWalks(buys, sells(100)).moves['bs.inventory']).toBeUndefined();
    expect(addWalks(buys, sells(100)).moves['cf.inventory']).toBeUndefined();
  });
  it('keeps the reason from the step that moved a line, and shows the steps when there were several', () => {
    const { why, moves: m } = addWalks(buys, sells(60));
    expect(Object.keys(why)).toEqual(Object.keys(m));
    expect(why['is.revenue']).toBe('A sale of $90m.');
    expect(why['bs.inventory']).toBe('Step by step it goes +$100m, then -$60m, which makes +$40m.');
    expect(why['bs.cash']).toBe('The cash flow statement ends at -$10m, so cash is down $10m.');
  });
  it('leaves one walk alone as it is, words and all', () => {
    expect(addWalks(buys)).toEqual(buys);
  });
  it('is nothing when there is nothing to add', () => {
    expect(addWalks()).toMatchObject({ moves: {}, why: {}, tax: 0, summary: 'Nothing moves on any of the three statements.' });
  });
  it('says so when only part of the income statement moves', () => {
    expect(addWalks(buys, sells(90)).say).toMatch(/^Taken together, the changes on the income statement cancel out, and net income stays the same\./);
    const dividend = walkOf({ postings: [dr('retained', 8, 'dividends'), cr('cash', 8)], preferredDividend: 8 }, { say: 'Pays.' });
    expect(addWalks(buys, dividend).say).toMatch(/^Taken together, net income does not change, and the part left for common shareholders is down \$8m\./);
    expect(addWalks(buys, walkOf({ postings: [dr('cash', 5), cr('commonStock', 5, 'stockIssued')] }, { say: 'Sells shares.' })).say).toMatch(/^Taken together, nothing changes on the income statement\./);
  });
});
