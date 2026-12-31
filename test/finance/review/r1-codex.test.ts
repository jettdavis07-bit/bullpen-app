/** Independent R1 checks. Calculate from the questions, then check the grading and explanations. */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build } from '~/core/exercise';
import { walkDrill } from '~/drills/walks';
import type { BalanceSheet, CashFlow, IncomeStatement } from '~/finance/types';
import {
  EVENTS,
  addWalks,
  applyTo,
  audit,
  eventById,
  flowLines,
  startValues,
  totalBs,
  totalCf,
  totalIs,
  type EventKind,
  type Values,
} from '~/finance/events';

function example(id: string, stage = 0, changes: Values = {}) {
  const event = eventById(id);
  const values = { ...startValues(event), ...changes };
  return {
    prompt: event.ask(values, stage),
    walk: event.walk(values, stage),
    slips: event.slips?.(values, stage) ?? [],
    still: event.still?.(values, stage),
  };
}

/** The first-year lease questions in a run of seeds, each with the numbers as the page prints them. */
const LEASE_SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
const dollars = (text: string, pattern: RegExp) => Number(pattern.exec(text)?.[1] ?? NaN);
const leaseYears = (id: 'operating-lease' | 'finance-lease', about: RegExp) =>
  LEASE_SEEDS.map((seed) => build(walkDrill(eventById(id)), seed)).filter((question) => about.test(question.prompt));
const warehouseLeases = leaseYears('operating-lease', /is one year into/);
const equipmentLeases = leaseYears('finance-lease', /In the first year/);
const oneDecimal = (x: number) => (Math.round((Math.abs(x) + 1e-9) * 10) / 10) * Math.sign(x);
/** Each line of the first year, worked out from nothing but the numbers on the page. */
function leaseByHand(prompt: string): Record<string, number> {
  const opening = dollars(prompt, /went on the books at \$([\d.]+)m/), tax = dollars(prompt, /(?:tax rate is|books, at) ([\d.]+)%/) / 100;
  if (/operating lease/.test(prompt)) {
    const rent = dollars(prompt, /pays \$([\d.]+)m of rent/), interest = (opening * dollars(prompt, /using an? ([\d.]+)% rate/)) / 100;
    const profit = -rent * (1 - tax);
    return { 'is.sga': rent, 'is.netIncome': profit, 'cf.cfo': profit, 'bs.cash': profit, 'bs.rouAsset': interest - rent, 'bs.leases': interest - rent, 'bs.retained': profit };
  }
  const life = dollars(prompt, /^An? (\d+)-year/), payment = dollars(prompt, /pays \$([\d.]+)m at the end/), interest = dollars(prompt, /first year \$([\d.]+)m of that/);
  const used = opening / life, profit = -(used + interest) * (1 - tax), cash = (used + interest) * tax - payment;
  return {
    'is.amortization': used, 'is.interestExpense': interest, 'is.netIncome': profit, 'cf.da': used, 'cf.cfo': profit + used, 'cf.debtRepaid': interest - payment,
    'cf.cff': interest - payment, 'cf.change': cash, 'bs.cash': cash, 'bs.rouAsset': -used, 'bs.leases': interest - payment, 'bs.retained': profit,
  };
}
const opening = {
  label: 'Opening',
  is: totalIs({}),
  cf: totalCf({}),
  bs: totalBs({ cash: 300, commonStock: 200, retained: 100 }),
};
const earnout = example('earnout').walk;
const dividend = example('dividend-declared').walk;
const combined = applyTo(opening, addWalks(earnout, dividend));

describe('R1 accounting checks', () => {
  it('keeps gross lease payments separate from principal and the tax benefit', () => {
    const { moves } = example('finance-lease', 1, { value: 50, rate: 0.06, life: 4, tax: 0.25 }).walk;
    expect(moves['is.amortization']).toBe(12.5);
    expect(moves['is.taxCurrent']).toBe(-3.875);
    expect(moves['cf.cfo']).toBe(0.875);
    // The payment is 14.42957462, printed as $14.4m, and the books go on from the printed number: 14.4 - 3.
    expect(moves['cf.cff']).toBeCloseTo(-11.4, 9);
    for (const question of equipmentLeases) {
      expect(question.kind).toBe('flow');
      expect(question.prompt).toMatch(/pays \$[\d.]+m at the end of every year\. In the first year \$[\d.]+m of that is interest, and \$[\d.]+m comes off/);
      expect(check(question, perfect(question)).right).toBe(true);
    }
  });

  it('shows the changes that follow from the numbers printed in every lease question', () => {
    for (const question of [...warehouseLeases, ...equipmentLeases]) {
      if (question.kind !== 'flow') throw Error('Expected a statement drill');
      const byHand = leaseByHand(question.prompt);
      for (const line of question.lines) if (line.id in byHand) expect([question.prompt, line.id, oneDecimal(line.answer)]).toEqual([question.prompt, line.id, oneDecimal(byHand[line.id])]);
    }
  });

  it('can reconcile both events separately and the combined balance sheet by hand', () => {
    for (const walk of [earnout, dividend]) {
      expect(audit(opening, applyTo(opening, walk))).toEqual([]);
    }
    expect(combined.bs).toMatchObject({
      cash: 200,
      ppe: 70,
      goodwill: 50,
      accrued: 40,
      retained: 80,
      assets: 320,
      claims: 320,
    });
    expect(combined.cf).toMatchObject({ cfi: -100, cff: 0, cfo: 0, dividends: 0 });
  });

  it('reverses the temporary difference even while both schedules still depreciate the asset', () => {
    const yearOne = example('faster-tax-depreciation', 0, { share: 0.6 });
    const yearTwo = example('faster-tax-depreciation', 1, { share: 0.6 });
    expect(yearOne.walk.moves['bs.dtl']).toBe(10);
    expect(yearTwo.walk.moves['is.taxCurrent']).toBe(-2.5);
    expect(yearTwo.walk.moves['bs.dtl']).toBe(-2.5);
  });

  it('keeps the preferred dividend out of net income and takes it from income available to common', () => {
    const { moves } = example('preferred-stock', 1).walk;
    expect(moves['is.netIncome'] ?? 0).toBe(0);
    expect(moves['is.toCommon']).toBe(-8);
    expect(moves['cf.cff']).toBe(-8);
  });

  it('distinguishes the deductible goodwill charge from the net decline in assets', () => {
    const { moves } = example('goodwill-deductible').walk;
    expect(moves).toMatchObject({
      'bs.goodwill': -100,
      'bs.dta': 25,
      'bs.assets': -75,
      'is.taxDeferred': -25,
    });
  });

  it('compounds PIK without recording new financing proceeds', () => {
    const { moves } = example('pik', 1, { amount: 150, rate: 0.12, tax: 0.3 }).walk;
    // Year two opens at 168. Its interest is 20.16 and the only cash is the tax saving.
    expect(moves).toMatchObject({ 'is.interestExpense': 20.16, 'bs.debt': 20.16, 'cf.cfo': 6.048 });
    expect(moves['cf.debtIssued'] ?? 0).toBe(0);
  });

  it('shows the two gross financing flows even when a refinancing nets to zero', () => {
    const { moves } = example('refinance', 0, { amount: 400 }).walk;
    expect(moves).toMatchObject({ 'cf.debtIssued': 400, 'cf.debtRepaid': -400 });
  });

  it('keeps a stock award and a cash exercise separate', () => {
    const award = example('stock-pay', 0, { amount: 18, tax: 0.3 }).walk;
    const exercise = example('option-exercise', 0, { options: 3, strike: 12 }).walk;
    expect(award.moves).toMatchObject({
      'is.ebitda': -18,
      'bs.commonStock': 18,
      'cf.stockComp': 18,
      'cf.cfo': 5.4,
    });
    expect(exercise.moves).toMatchObject({ 'cf.stockIssued': 36, 'bs.commonStock': 36 });
    expect(exercise.moves['is.stockComp'] ?? 0).toBe(0);
  });

  it('charges an inventory loss to cost of sales once and sells at the new basis', () => {
    const values = { cost: 80, loss: 30, extra: 10, tax: 0.2 };
    const loss = example('inventory-write-down', 0, values).walk;
    expect(loss.moves).toMatchObject({ 'is.cogs': 30, 'is.ebitda': -30, 'cf.inventory': 30, 'cf.cfo': 6 });
    expect(loss.moves['cf.writeDowns'] ?? 0).toBe(0);
    expect(example('inventory-write-down', 1, values).walk.moves).toMatchObject({
      'is.cogs': 50,
      'is.revenue': 60,
    });
  });

  it('grosses up goodwill for the tax on a customer list, then releases the liability without cash', () => {
    const values = { price: 550, ppe: 250, intangibles: 120, life: 10, tax: 0.3 };
    const deal = example('buy-company-write-ups', 0, values).walk;
    const year = example('buy-company-write-ups', 1, values).walk;
    expect(deal.moves).toMatchObject({ 'bs.goodwill': 216, 'bs.dtl': 36 });
    expect(year.moves).toMatchObject({ 'is.amortization': 12, 'is.taxDeferred': -3.6, 'bs.dtl': -3.6 });
    expect(year.moves['bs.cash'] ?? 0).toBe(0);
  });

  it('consolidates full fair value and splits only the after-tax result', () => {
    const values = { price: 120, assets: 60, revenue: 100, costs: 40, tax: 0.3 };
    const deal = example('buys-80-percent', 0, values).walk;
    const year = example('buys-80-percent', 1, values).walk;
    expect(deal.moves).toMatchObject({ 'bs.ppe': 60, 'bs.nci': 30, 'bs.goodwill': 90, 'cf.cfi': -120 });
    expect(year.moves).toMatchObject({ 'is.revenue': 100, 'cf.cfo': 42, 'bs.nci': 8.4, 'bs.retained': 33.6 });
  });
});

// Each case below failed on the reviewed revision. The fixes make them pass, so they now run as ordinary tests.
describe('R1 counterexamples', () => {
  const finding = it;
  finding.each([['the warehouse', warehouseLeases], ['the equipment', equipmentLeases]])('accepts every change for %s worked out from the question, with one decimal or with all of them', (_, questions) => {
    expect(questions.length).toBeGreaterThan(100);
    const refused: string[] = [];
    for (const question of questions) {
      const byHand = leaseByHand(question.prompt);
      for (const write of [(x: number) => oneDecimal(x).toFixed(1), (x: number) => String(x)]) {
        const response = perfect(question);
        if (response.kind !== 'flow') throw Error('Expected a statement drill');
        for (const line of Object.keys(response.values)) if (line in byHand) response.values[line] = write(byHand[line]);
        refused.push(...check(question, response).marks.filter((mark) => !mark.ok).map((mark) => `${mark.at}: ${response.values[mark.at]}, wants ${mark.want} | ${question.prompt}`));
      }
    }
    expect(refused).toEqual([]);
  });

  finding('accepts an unpaid dividend and a separate acquisition liability in the same year', () => {
    expect(audit(opening, combined)).toEqual([]);
  });

  finding('gives enough information to calculate the cash earned over the entire trading cycle', () => {
    const cases = [40, 60].map((cost) => example('trading-cycle', 3, { cost, price: 100, tax: 0.25 }));
    expect(new Set(cases.map((c) => c.walk.say)).size).toBeLessThanOrEqual(
      new Set(cases.map((c) => c.prompt)).size,
    );
  });

  finding('does not infer a unique membership duration from the remaining dollar balance', () => {
    const cases = [
      example('subscription', 1, { amount: 24, months: 6 }),
      example('subscription', 1, { amount: 48, months: 9 }),
    ];
    expect(new Set(cases.map((c) => c.walk.why['is.revenue'])).size).toBeLessThanOrEqual(
      new Set(cases.map((c) => c.prompt)).size,
    );
  });

  finding('does not require a cash receipt to recognize a contract liability', () => {
    const slip = example('contract-signed').slips.find((s) => s.line === 'bs.deferredRevenue');
    expect(slip?.note ?? '').not.toMatch(/deferred revenue needs cash/i);
  });

  finding('does not label a figure excluding the equipment loss as reported EBITDA', () => {
    expect(example('restructuring').walk.say).not.toMatch(/reported EBITDA is down by the \$30m/i);
  });

  finding('distinguishes the gross goodwill loss from the decline in net carrying amount', () => {
    const { why } = example('goodwill-deductible').walk;
    expect(why['bs.goodwill']).not.toContain('worth $100m less');
  });

  finding('does not wait for tax depreciation to end when only 60% is deducted up front', () => {
    const { walk } = example('faster-tax-depreciation', 0, { share: 0.6 });
    expect(walk.why['bs.dtl']).not.toMatch(/after the tax return runs out/i);
  });

  finding(
    'does not require actual defaults to exceed the allowance before another credit loss charge',
    () => {
      expect(example('bad-debts', 1).walk.say).not.toMatch(
        /only if losses turn out bigger than the allowance/i,
      );
    },
  );

  finding('recognizes the change below net income in a preferred dividend walk', () => {
    const { walk, still } = example('preferred-stock', 1);
    const net = flowLines(walk, { ask: 'movers', still }).find((line) => line.id === 'is.netIncome');
    expect(net?.note ?? '').not.toContain('Nothing on the income statement changes');
  });
});

// Work from the transaction. Count operating receipts and payments directly, before tax.
// A change in inventory, payables or accruals from investing or financing stays out of CFO.
interface Change {
  income?: Partial<IncomeStatement>;
  balances?: Partial<BalanceSheet>;
  receipts?: number;
  flows?: Partial<CashFlow>;
  preferredDividend?: number;
}

function expectedLines(
  { income = {}, balances = {}, receipts = 0, flows = {}, preferredDividend = 0 }: Change,
  tax: number,
) {
  const {
    revenue = 0,
    cogs = 0,
    sga = 0,
    rd = 0,
    stockComp = 0,
    depreciation = 0,
    amortization = 0,
    writeDowns = 0,
    interestExpense = 0,
    interestIncome = 0,
    otherIncome = 0,
    toNci = 0,
  } = income;
  const grossProfit = revenue - cogs;
  const ebitda = grossProfit - sga - rd - stockComp;
  const ebit = ebitda - depreciation - amortization - writeDowns;
  const preTax = ebit + interestIncome + otherIncome - interestExpense;
  const { taxCurrent = preTax * tax, taxDeferred = 0 } = income;
  const netIncome = preTax - taxCurrent - taxDeferred;
  const toCommon = netIncome - toNci - preferredDividend;

  const {
    receivables = 0,
    inventory = 0,
    prepaid = 0,
    ppe = 0,
    rouAsset = 0,
    intangibles = 0,
    goodwill = 0,
    investments = 0,
    dta = 0,
    payables = 0,
    accrued = 0,
    deferredRevenue = 0,
    taxesPayable = 0,
    revolver = 0,
    debt = 0,
    leases = 0,
    dtl = 0,
    preferred = 0,
    commonStock = 0,
    nci = 0,
  } = balances;
  const {
    capex = 0,
    acquisitions = 0,
    saleProceeds = 0,
    debtIssued = 0,
    debtRepaid = 0,
    stockIssued = 0,
    buybacks = 0,
    dividends = 0,
  } = flows;
  const operating = receipts - taxCurrent + taxesPayable;
  const investing = capex + acquisitions + saleProceeds;
  const financing = debtIssued + debtRepaid + stockIssued + buybacks + dividends;
  const cash = operating + investing + financing;
  const retained = netIncome - toNci + (balances.retained ?? 0);
  const assets =
    cash + receivables + inventory + prepaid + ppe + rouAsset + intangibles + goodwill + investments + dta;
  const liabilities = payables + accrued + deferredRevenue + taxesPayable + revolver + debt + leases + dtl;
  const equity = preferred + commonStock + retained + nci;
  const statements = {
    is: { ...income, grossProfit, ebitda, ebit, preTax, taxCurrent, taxDeferred, netIncome, toCommon },
    cf: {
      netIncome,
      da: depreciation + amortization,
      stockComp,
      writeDowns,
      deferredTax: taxDeferred,
      receivables: -receivables,
      inventory: -inventory,
      prepaid: -prepaid,
      payables,
      accrued,
      deferredRevenue,
      taxesPayable,
      ...flows,
      cfo: operating,
      cfi: investing,
      cff: financing,
      change: cash,
    },
    bs: { ...balances, cash, retained, assets, liabilities, equity, claims: liabilities + equity },
  };
  const wanted: Record<string, number> = {};
  for (const [part, lines] of Object.entries(statements)) {
    for (const [line, value] of Object.entries(lines)) wanted[part + '.' + line] = value;
  }
  return wanted;
}

const service = (amount: number): Change => ({ income: { revenue: amount }, receipts: amount });
const expense = (amount: number): Change => ({ income: { sga: amount }, receipts: -amount });
const collect = (amount: number): Change => ({ balances: { receivables: -amount }, receipts: amount });
const paySupplier = (amount: number): Change => ({ balances: { payables: -amount }, receipts: -amount });
const advance = (amount: number): Change => ({ balances: { deferredRevenue: amount }, receipts: amount });
const sale = (revenue: number, cogs: number, paid = 0): Change => ({
  income: { revenue, cogs },
  balances: { inventory: -cogs, deferredRevenue: -paid },
  receipts: revenue - paid,
});
const machinePurchase = (amount: number): Change => ({
  balances: { ppe: amount },
  flows: { capex: -amount },
});
const depreciate = (depreciation: number, interestExpense = 0): Change => ({
  income: { depreciation, interestExpense },
  balances: { ppe: -depreciation },
  receipts: -interestExpense,
});
const issue = (amount: number): Change => ({
  balances: { commonStock: amount },
  flows: { stockIssued: amount },
});
const borrow = (amount: number): Change => ({ balances: { debt: amount }, flows: { debtIssued: amount } });
const interestPaid = (interestExpense: number): Change => ({
  income: { interestExpense },
  receipts: -interestExpense,
});
const stake = (price: number): Change => ({
  balances: { investments: price },
  flows: { acquisitions: -price },
});
/** Lease books are kept in the amounts the question prints: two decimals when an amount comes out even there, three below one, and one otherwise. */
const asPrinted = (x: number) => {
  const cents = x * 100, k = Math.abs(cents - Math.round(cents)) < 1e-6 ? 100 : x < 1 ? 1000 : 10;
  return Math.round(x * k + 1e-9) / k;
};
const pvFactor = (years: number, rate: number) =>
  Array.from({ length: years }, (_, i) => (1 + rate) ** -(i + 1)).reduce((sum, factor) => sum + factor, 0);

// Each row follows the stages of one question. Omitted lines start at zero.
const forecasts: Record<string, (values: Values) => Change[]> = {
  'cash-sale': ({ amount }) => [service(amount)],
  'credit-sale': ({ amount }) => [
    { income: { revenue: amount }, balances: { receivables: amount } },
    collect(amount),
  ],
  'cash-cost': ({ amount }) => [expense(amount)],
  'accrued-wages': ({ amount }) => [
    { income: { sga: amount }, balances: { accrued: amount } },
    { receipts: -amount, balances: { accrued: -amount } },
  ],
  'customers-pay-later': ({ revenue, days }) => [collect((-revenue * days) / 365)],
  'pays-suppliers-later': ({ cogs, days }) => [paySupplier((-cogs * days) / 365)],
  'growth-uses-cash': ({ sales, margin, receivables, inventory, payables }) => [
    {
      income: { revenue: sales, cogs: sales * (1 - margin) },
      balances: {
        receivables: sales * receivables,
        inventory: sales * inventory,
        payables: sales * payables,
      },
      receipts: sales * (margin - receivables - inventory + payables),
    },
  ],
  factoring: ({ amount, discount }) => [
    {
      income: { otherIncome: -amount * discount },
      balances: { receivables: -amount },
      receipts: amount * (1 - discount),
    },
  ],
  'interest-on-cash': ({ cash, rate }) => [
    { income: { interestIncome: cash * rate }, receipts: cash * rate },
  ],
  restructuring: ({ equipment, severance }) => [
    {
      income: { sga: severance, writeDowns: equipment },
      balances: { ppe: -equipment },
      receipts: -severance,
    },
  ],
  'new-business': ({ raise, machine, beans, sales }) => [
    issue(raise),
    machinePurchase(machine),
    { balances: { inventory: beans, payables: beans } },
    sale(sales, beans),
    {
      income: { depreciation: machine / 10 },
      balances: { ppe: -machine / 10, payables: -beans },
      receipts: -beans,
    },
  ],
  'inventory-cash': ({ cost, price }) => [
    { receipts: -cost, balances: { inventory: cost } },
    sale(price, cost),
  ],
  'trading-cycle': ({ cost, price }) => [
    { balances: { inventory: cost, payables: cost } },
    paySupplier(cost),
    { income: { revenue: price, cogs: cost }, balances: { receivables: price, inventory: -cost } },
    collect(price),
  ],
  'seasonal-build': ({ cost, price, rate }) => [
    { receipts: -cost, balances: { inventory: cost, revolver: cost }, flows: { debtIssued: cost } },
    {
      income: { revenue: price, cogs: cost, interestExpense: (cost * rate) / 4 },
      receipts: price - (cost * rate) / 4,
      balances: { inventory: -cost, revolver: -cost },
      flows: { debtRepaid: -cost },
    },
  ],
  'factory-wages': ({ wages, sold, value }) => [
    { receipts: -wages, balances: { inventory: wages } },
    sale(value * sold, wages * sold),
  ],
  'lifo-instead': ({ gap }) => [{ income: { cogs: gap }, balances: { inventory: -gap } }],
  'customer-returns': ({ refund, cost }) => [sale(-refund, -refund * cost)],
  'customer-prepays': ({ amount, cost }) => [
    advance(amount),
    { income: { revenue: amount, cogs: cost }, receipts: -cost, balances: { deferredRevenue: -amount } },
  ],
  subscription: ({ amount, months }) => {
    const left = (amount * (12 - months)) / 12;
    return [
      { income: { revenue: amount - left }, receipts: amount, balances: { deferredRevenue: left } },
      { income: { revenue: left }, balances: { deferredRevenue: -left } },
    ];
  },
  'gift-cards': ({ amount, used, cost }) => [
    advance(amount),
    sale(amount * used, amount * used * cost, amount * used),
    { income: { revenue: amount * (1 - used) }, balances: { deferredRevenue: -amount * (1 - used) } },
  ],
  'customer-deposit': ({ price, cost, deposit }) => [advance(deposit), sale(price, cost, deposit)],
  'contract-signed': ({ total, years }) => [{}, service(total / years)],
  'builder-contract': ({ total, done, cost, paid }) => [
    {
      income: { revenue: total * done, cogs: total * done * cost },
      receipts: paid - total * done * cost,
      balances: { receivables: total * done - paid },
    },
  ],
  'marketplace-net': ({ sales, fee }) => [
    { income: { revenue: sales * fee }, receipts: sales, balances: { payables: sales * (1 - fee) } },
    paySupplier(sales * (1 - fee)),
  ],
  'prepaid-insurance': ({ amount, months }) => [
    { receipts: -amount, balances: { prepaid: amount } },
    { income: { sga: (amount * months) / 12 }, balances: { prepaid: (-amount * months) / 12 } },
  ],
  warranty: ({ amount, tax }) => [
    {
      income: { cogs: amount, taxCurrent: 0, taxDeferred: -amount * tax },
      balances: { dta: amount * tax, accrued: amount },
    },
    {
      income: { taxCurrent: -amount * tax, taxDeferred: amount * tax },
      balances: { dta: -amount * tax, accrued: -amount },
      receipts: -amount,
    },
  ],
  lawsuit: ({ expected, extra }) => [
    { income: { sga: expected }, balances: { accrued: expected } },
    { income: { sga: extra }, balances: { accrued: -expected }, receipts: -expected - extra },
  ],

  'depreciation-up': ({ amount }) => [depreciate(amount)],
  'buys-factory': ({ cost, life }) => [machinePurchase(cost), depreciate(cost / life)],
  'capex-and-depreciation': ({ capex, depreciation }) => [
    { income: { depreciation }, balances: { ppe: capex - depreciation }, flows: { capex: -capex } },
  ],
  'factory-with-debt': ({ cost, life, rate }) => {
    const book = cost - cost / life;
    return [
      { balances: { ppe: cost, debt: cost }, flows: { debtIssued: cost, capex: -cost } },
      depreciate(cost / life, cost * rate),
      { income: { writeDowns: book }, balances: { ppe: -book, debt: -cost }, flows: { debtRepaid: -cost } },
    ];
  },
  'equipment-unpaid': ({ amount }) => [
    { balances: { ppe: amount, payables: amount }, flows: { payables: 0 } },
    { balances: { payables: -amount }, flows: { capex: -amount, payables: 0 } },
  ],
  'capitalized-interest': ({ cost, rate, life }) => [
    machinePurchase(cost * rate),
    depreciate((cost * (1 + rate)) / life, cost * rate),
  ],
  'capitalized-software': ({ amount, life }) => [
    { balances: { intangibles: amount }, flows: { capex: -amount } },
    { income: { amortization: amount / life }, balances: { intangibles: -amount / life } },
  ],
  'capitalize-instead': ({ amount, life }) => [
    {
      income: { rd: -amount, amortization: amount / life },
      receipts: amount,
      flows: { capex: -amount },
      balances: { intangibles: amount - amount / life },
    },
  ],
  'longer-life': ({ book, before, after, tax }) => {
    const saved = book / before - book / after;
    return [
      {
        income: { depreciation: -saved, taxCurrent: 0, taxDeferred: saved * tax },
        balances: { ppe: saved, dtl: saved * tax },
      },
    ];
  },
  'goodwill-write-down': ({ amount }) => [
    { income: { writeDowns: amount, taxCurrent: 0 }, balances: { goodwill: -amount } },
  ],
  'goodwill-deductible': ({ amount, tax }) => [
    {
      income: { writeDowns: amount, taxCurrent: 0, taxDeferred: -amount * tax },
      balances: { goodwill: -amount, dta: amount * tax },
    },
  ],
  'ppe-write-down': ({ amount }) => [{ income: { writeDowns: amount }, balances: { ppe: -amount } }],
  'intangible-write-down': ({ amount, tax }) => [
    {
      income: { writeDowns: amount, taxCurrent: 0, taxDeferred: -amount * tax },
      balances: { intangibles: -amount, dtl: -amount * tax },
    },
  ],
  'inventory-write-down': ({ cost, loss, extra }) => [
    { income: { cogs: loss }, balances: { inventory: -loss } },
    sale(cost - loss + extra, cost - loss),
  ],
  'bad-debts': ({ owed, share }) => [
    { income: { sga: owed * share }, balances: { receivables: -owed * share } },
    {},
  ],
  'sale-at-gain': ({ book, gain }) => [
    {
      income: { otherIncome: gain },
      balances: { ppe: -book },
      flows: { gains: -gain, saleProceeds: book + gain },
    },
  ],
  'sale-at-loss': ({ book, loss }) => [
    {
      income: { otherIncome: -loss },
      balances: { ppe: -book },
      flows: { gains: loss, saleProceeds: book - loss },
    },
  ],
  'sell-division': ({ ppe, inventory, goodwill, gain }) => [
    {
      income: { otherIncome: gain },
      balances: { ppe: -ppe, goodwill: -goodwill, inventory: -inventory },
      flows: { gains: -gain, saleProceeds: gain + ppe + inventory + goodwill, inventory: 0 },
    },
  ],
  'loan-life': ({ amount, rate }) => [
    borrow(amount),
    interestPaid(amount * rate),
    { balances: { debt: -amount }, flows: { debtRepaid: -amount } },
  ],
  'loan-payment': ({ principal, interest }) => [
    {
      income: { interestExpense: interest },
      receipts: -interest,
      balances: { debt: -principal },
      flows: { debtRepaid: -principal },
    },
  ],
  'floating-rate-up': ({ debt, rise }) => [interestPaid(debt * rise)],
  revolver: ({ amount, rate }) => [
    { balances: { revolver: amount }, flows: { debtIssued: amount } },
    {
      income: { interestExpense: amount * rate },
      receipts: -amount * rate,
      balances: { revolver: -amount },
      flows: { debtRepaid: -amount },
    },
  ],
  pik: ({ amount, rate }) =>
    [amount * rate, amount * (1 + rate) * rate].map((interest) => ({
      income: { interestExpense: interest },
      balances: { debt: interest },
      flows: { gains: interest },
    })),
  'financing-fees': ({ amount, fee, life, rate }) => {
    const annualFee = (amount * fee) / life;
    return [
      borrow(amount * (1 - fee)),
      {
        income: { interestExpense: amount * rate + annualFee },
        receipts: -amount * rate,
        balances: { debt: annualFee },
        flows: { gains: annualFee },
      },
    ];
  },
  refinance: ({ amount, before, after }) => [
    { flows: { debtIssued: amount, debtRepaid: -amount } },
    interestPaid(amount * (after - before)),
  ],
  'repay-at-premium': ({ amount, premium }) => [
    {
      income: { otherIncome: -amount * premium },
      balances: { debt: -amount },
      flows: { gains: amount * premium, debtRepaid: -amount * (1 + premium) },
    },
  ],
  'buy-debt-at-discount': ({ amount, discount }) => [
    {
      income: { otherIncome: amount * discount },
      balances: { debt: -amount },
      flows: { gains: -amount * discount, debtRepaid: -amount * (1 - discount) },
    },
  ],
  'debt-for-equity': ({ amount, worth }) => [
    {
      income: { otherIncome: amount * (1 - worth) },
      balances: { commonStock: amount * worth, debt: -amount },
      flows: { gains: -amount * (1 - worth) },
    },
  ],
  'convertible-converts': ({ amount, coupon }) => [
    { balances: { debt: -amount, commonStock: amount } },
    interestPaid(-amount * coupon),
  ],
  'dividend-recap': ({ amount, rate }) => [
    { balances: { debt: amount, retained: -amount }, flows: { debtIssued: amount, dividends: -amount } },
    interestPaid(amount * rate),
  ],
  'operating-lease': ({ rent, rate, years }) => {
    const value = asPrinted(rent * pvFactor(years, rate));
    const reduction = asPrinted(rent - asPrinted(value * rate));
    return [
      { balances: { rouAsset: value, leases: value } },
      { income: { sga: rent }, receipts: -rent, balances: { rouAsset: -reduction, leases: -reduction } },
    ];
  },
  'finance-lease': ({ value, rate, life }) => {
    const principal = asPrinted(asPrinted(value / pvFactor(life, rate)) - value * rate), used = asPrinted(value / life);
    return [
      { balances: { rouAsset: value, leases: value } },
      {
        income: { amortization: used, interestExpense: value * rate },
        receipts: -value * rate,
        balances: { rouAsset: -used, leases: -principal },
        flows: { debtRepaid: -principal },
      },
    ];
  },
  'sale-leaseback': ({ rent, gain, book }) => [
    {
      income: { otherIncome: gain },
      balances: { ppe: -book, leases: rent, rouAsset: rent },
      flows: { saleProceeds: book + gain, gains: -gain },
    },
  ],
  'issue-stock': ({ amount }) => [issue(amount)],
  ipo: ({ primary, fee }) => [issue(primary * (1 - fee))],
  buyback: ({ amount }) => [{ balances: { commonStock: -amount }, flows: { buybacks: -amount } }],
  'levered-buyback': ({ amount, rate }) => [
    { balances: { commonStock: -amount, debt: amount }, flows: { buybacks: -amount, debtIssued: amount } },
    interestPaid(amount * rate),
  ],
  'dividend-paid': ({ amount }) => [{ balances: { retained: -amount }, flows: { dividends: -amount } }],
  'dividend-declared': ({ amount }) => [
    { balances: { retained: -amount, accrued: amount }, flows: { accrued: 0 } },
    { balances: { accrued: -amount }, flows: { dividends: -amount, accrued: 0 } },
  ],
  'stock-pay': ({ amount }) => [{ income: { stockComp: amount }, balances: { commonStock: amount } }],
  'option-exercise': ({ options, strike }) => [issue(options * strike)],
  'preferred-stock': ({ amount, rate }) => [
    { balances: { preferred: amount }, flows: { stockIssued: amount } },
    {
      balances: { retained: -amount * rate },
      flows: { dividends: -amount * rate },
      preferredDividend: amount * rate,
    },
  ],

  'faster-tax-depreciation': ({ cost, tax, life, share }) =>
    [cost * share, (cost * (1 - share)) / (life - 1)].map((deduction) => {
      const deferred = (deduction - cost / life) * tax;
      return {
        income: { depreciation: cost / life, taxCurrent: -deduction * tax, taxDeferred: deferred },
        balances: { ppe: -cost / life, dtl: deferred },
      };
    }),
  'net-operating-loss': ({ profit, loss, tax }) => [
    {
      income: { revenue: 100 - loss, sga: 100, taxCurrent: 0, taxDeferred: -loss * tax },
      receipts: -loss,
      balances: { dta: loss * tax },
    },
    {
      income: { revenue: 100 + profit, sga: 100, taxCurrent: (profit - loss) * tax, taxDeferred: loss * tax },
      receipts: profit,
      balances: { dta: -loss * tax },
    },
  ],
  'valuation-allowance': ({ amount }) => [{ income: { taxDeferred: amount }, balances: { dta: -amount } }],
  'tax-rate-cut': ({ before, after, gap }) => [
    { income: { taxDeferred: gap * (after - before) }, balances: { dtl: gap * (after - before) } },
  ],
  'taxes-owed': ({ profit, tax }) => [
    { income: { revenue: profit }, receipts: profit, balances: { taxesPayable: profit * tax } },
    { balances: { taxesPayable: -profit * tax } },
  ],
  'fine-not-deductible': ({ amount }) => [{ income: { sga: amount, taxCurrent: 0 }, receipts: -amount }],
  'tax-credit': ({ amount }) => [{ income: { taxCurrent: -amount } }],
  'buy-company-cash': ({ price, equipment, inventory }) => [
    {
      balances: { ppe: equipment, inventory, goodwill: price - equipment - inventory },
      flows: { acquisitions: -price, inventory: 0 },
    },
  ],
  'buy-company-stock': ({ price, equipment }) => [
    { balances: { ppe: equipment, goodwill: price - equipment, commonStock: price } },
  ],
  'buy-company-debt': ({ price, equipment, rate, revenue, costs }) => [
    {
      balances: { ppe: equipment, goodwill: price - equipment, debt: price },
      flows: { acquisitions: -price, debtIssued: price },
    },
    {
      income: { revenue, sga: costs, depreciation: equipment / 10, interestExpense: price * rate },
      receipts: revenue - costs - price * rate,
      balances: { ppe: -equipment / 10 },
    },
  ],
  'buy-company-with-debt': ({ price, equipment, debt }) => [
    {
      balances: { ppe: equipment, debt, goodwill: price + debt - equipment },
      flows: { acquisitions: -price },
    },
  ],
  'buy-company-write-ups': ({ price, ppe, intangibles, tax, life }) => [
    {
      balances: { ppe, intangibles, dtl: intangibles * tax, goodwill: price - ppe - intangibles * (1 - tax) },
      flows: { acquisitions: -price },
    },
    {
      income: { amortization: intangibles / life, taxCurrent: 0, taxDeferred: (-intangibles * tax) / life },
      balances: { intangibles: -intangibles / life, dtl: (-intangibles * tax) / life },
    },
  ],
  'deal-fees': ({ amount }) => [{ income: { sga: amount, taxCurrent: 0 }, receipts: -amount }],
  'bargain-purchase': ({ worth, saved }) => [
    {
      income: { otherIncome: saved },
      balances: { ppe: worth },
      flows: { acquisitions: saved - worth, gains: -saved },
    },
  ],
  earnout: ({ cash, expected, equipment, rise }) => [
    {
      balances: { ppe: equipment, accrued: expected, goodwill: cash + expected - equipment },
      flows: { acquisitions: -cash, accrued: 0 },
    },
    // Assume a liability measured at fair value with a post-deal change in operating expense.
    { income: { sga: rise }, balances: { accrued: rise } },
  ],
  'small-stake': ({ price, rise, tax }) => [
    stake(price),
    {
      income: { otherIncome: rise, taxCurrent: 0, taxDeferred: rise * tax },
      balances: { investments: rise, dtl: rise * tax },
      flows: { gains: -rise },
    },
    {
      income: { taxCurrent: rise * tax, taxDeferred: -rise * tax },
      balances: { investments: -price - rise, dtl: -rise * tax },
      flows: { saleProceeds: price + rise },
    },
  ],
  'equity-method': ({ price, income, share, dividend }) => [
    stake(price),
    {
      income: { otherIncome: share * income },
      balances: { investments: share * income },
      flows: { gains: -share * income },
    },
    {
      receipts: share * dividend,
      balances: { investments: -share * dividend },
      flows: { gains: share * dividend },
    },
  ],
  'buys-80-percent': ({ price, assets, revenue, costs, tax }) => {
    const outside = ((revenue - costs) * (1 - tax)) / 5;
    return [
      {
        balances: { ppe: assets, goodwill: price / 0.8 - assets, nci: price / 4 },
        flows: { acquisitions: -price },
      },
      {
        income: { revenue, sga: costs, toNci: outside },
        receipts: revenue - costs,
        balances: { nci: outside },
      },
    ];
  },
};

// Normal runs cover the starting, minimum and maximum inputs. R1_ALL=1 enumerates every dial setting.
function* scenarios(event: EventKind, index = 0, values: Values = {}): Generator<Values> {
  if (process.env.R1_ALL !== '1') {
    yield startValues(event);
    for (const bound of ['min', 'max'] as const) {
      yield Object.fromEntries(event.inputs.map((input) => [input.id, input[bound]]));
    }
    return;
  }
  const input = event.inputs[index];
  if (!input) {
    yield values;
    return;
  }
  const steps = Math.round((input.max - input.min) / input.step);
  for (let i = 0; i <= steps; i++) {
    const value = Number((input.min + i * input.step).toFixed(10));
    yield* scenarios(event, index + 1, { ...values, [input.id]: value });
  }
}

describe('R1 direct cash and profit calculations', () => {
  it('has an independent calculation for each event', () => {
    expect(Object.keys(forecasts).sort()).toEqual(EVENTS.map((event) => event.id).sort());
  });
  for (const [id, forecast] of Object.entries(forecasts)) {
    it(id, () => {
      const event = eventById(id);
      expect(forecast(startValues(event))).toHaveLength(event.stages.length);
      for (const values of scenarios(event)) {
        forecast(values).forEach((change, stage) => {
          const actual: Record<string, number> = event.walk(values, stage).moves;
          const expected = expectedLines(change, values.tax ?? 0);
          for (const line of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
            const wanted = expected[line] ?? 0;
            const received = actual[line] ?? 0;
            if (!Number.isFinite(received - wanted) || Math.abs(received - wanted) >= 1e-7) {
              expect.fail(
                `${id} stage ${stage}, ${JSON.stringify(values)}, ${line} expected ${wanted}, received ${received}`,
              );
            }
          }
        });
      }
    });
  }
});
