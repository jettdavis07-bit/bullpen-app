/**
 * The arithmetic behind the accounting questions. Results come from the accounting engine where it knows the event, and from the sum itself where it does not.
 *
 * `prove` reads every number in a question, in every part of it. Each one has to be an input or something worked out here, and everything listed here has to be
 * in the text. So a slip in the writing fails, and so does a figure that was changed in one place and not in another.
 */
import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { fmt, plain, say } from '~/core/fmt';
import { roundTo } from '~/core/num';
import { eventById, runningTotal, startValues, type Line, type Values } from '~/finance/events';
import { $ } from '~/finance/events/words';
import { partOf, says } from '../../helpers/says';

const all: Question[] = Object.values(import.meta.glob<{ questions: Question[] }>('../../../src/content/questions/acct/*.ts', { eager: true })).flatMap((m) => m.questions);

const PARTS = ['ask', 'short', 'full', 'trap', 'points', 'follow', 'options'] as const;
type Part = (typeof PARTS)[number];
/** Names with digits in them, and the "1." of a numbered list, are not amounts. */
const NAMES = /\b(?:10-K|10-Q|8-K)\b|^\d+\. /gm;
const NUMBER = /(\$?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(bn\b|m\b|x\b|%)?/g;
/** One amount, one key: "$7.5m" and a 7.5 in a table are 7.5, "$1.7bn" is 1700, and "25%", "4.0x" and "$2.11" stay as written, so a lost unit shows. */
function keys(s: string): string[] {
  return [...s.replace(NAMES, '').matchAll(NUMBER)].map(([token, dollar, whole, part = '', unit]) => {
    const n = Number(whole.replace(/,/g, '') + part);
    return unit === '%' || unit === 'x' || (dollar && !unit) ? token : String(roundTo(unit === 'bn' ? n * 1000 : n, 6));
  });
}
const key = (x: string | number): string => (typeof x === 'number' ? String(roundTo(Math.abs(x), 6)) : x);

const proved = new Set<string>();
function prove(id: string, given: (string | number)[], made: (string | number)[], want: Partial<Record<Part, string[]>> = {}): void {
  says(all, id, want);
  const q = all.find((x) => x.id === id)!, known = new Set([...given, ...made].map(key)), found = PARTS.flatMap((part) => keys(partOf(q, part)).map((k) => [k, part] as const));
  expect(found.filter(([k]) => !known.has(k)), `${id}: numbers nobody worked out`).toEqual([]);
  expect([...known].filter((k) => !found.some(([f]) => f === k)), `${id}: figures the text no longer has`).toEqual([]);
  proved.add(id);
}

/** What one stage of an engine event does to a line. */
const run = (id: string, over: Partial<Values> = {}, stage = 0) => {
  const e = eventById(id), m = e.walk({ ...startValues(e), ...over } as Values, stage).moves;
  return (line: Line): number => roundTo(m[line] ?? 0, 6);
};
/** The same, for every stage up to that one added together. */
const total = (id: string, over: Partial<Values> = {}, stage?: number) => {
  const e = eventById(id), m = runningTotal(e, { ...startValues(e), ...over } as Values, stage).moves;
  return (line: Line): number => roundTo(m[line] ?? 0, 6);
};
const T = 0.25;
/** "25%" in a sentence, "5.0%" in a table. */
const pct = (x: number, decimals = 0): string => say(x, 'pct', decimals), cell = (x: number): string => fmt(x, 'pct', { decimals: 1 });
const mult = (v: number): string => `${plain(v, 1)}x`;
const ps = (v: number, decimals = 2): string => `$${plain(v, decimals)}`;

describe('income statement', () => {
  it('01: down the page', () => {
    const revenue = 200, cogs = 120, sga = 30, da = 10, interest = 10, gross = revenue - cogs, ebit = gross - sga - da, pre = ebit - interest, net = pre * (1 - T);
    prove('acct.is-01', [revenue, cogs, sga, da, interest, pct(T)], [gross, ebit, pre, pre * T, net], { short: [`${$(revenue)} of revenue`, `${$(net)} of net income`], full: [`Gross profit | ${plain(gross, 1)}`] });
    expect(1 - ((pre - 10) * (1 - T)) / net).toBeCloseTo(1 / 3, 10); // "net income falls by a third"
  });
  it('02: a bakery', () => {
    const price = 5, cost = 2, fixed = 600_000;
    prove('acct.is-02', [ps(price, 0), ps(cost, 0), '$600,000'], [ps(price - cost, 0), pct((price - cost) / price), fixed / (price - cost)], { full: ['sell 200,000 loaves'] });
  });
  it('03: EBITDA both ways', () => {
    const net = 30, tax = 10, interest = 20, da = 40, ebit = net + tax + interest;
    expect(tax / (net + tax)).toBe(T);
    prove('acct.is-03', [net, tax, interest, da, 60, 5], [ebit, ebit + da], { full: [`${ebit} + ${da} = ${ebit + da}`] });
  });
  it('04: EBITDA against cash', () => {
    const left = (o: { ebitda: number; interest: number; tax: number; capex: number; wc: number }) => o.ebitda - o.interest - o.tax - o.capex + o.wc;
    const truck = { ebitda: 100, interest: 20, tax: 10, capex: 45, wc: -15 }, soft = { ebitda: 100, interest: 0, tax: 24, capex: 5, wc: 5 };
    expect((truck.ebitda - 40 - truck.interest) * T).toBe(truck.tax); // with $40m of depreciation
    expect((soft.ebitda - 4 - soft.interest) * T).toBe(soft.tax); // with $4m
    prove('acct.is-04', [100, 20, 10, 45, 15, 0, 24, 5], [left(truck), left(soft)], { short: [`with ${$(truck.ebitda)} of EBITDA. It pays ${$(truck.interest)} of interest and ${$(truck.tax)} of tax, spends ${$(truck.capex)} on trucks and has ${$(-truck.wc)} more`, `That leaves ${$(left(truck))}`] });
    expect(left(soft) / left(truck)).toBeGreaterThan(7);
  });
  it('05: price against volume', () => {
    const sales = 100, moves = 60, fixed = 30, profit = sales - moves - fixed, price = sales * 1.05 - moves - fixed, volume = (sales - moves) * 1.05 - fixed;
    const cup = 4, cost = 2.4, up = cup * 1.05, enough = Math.ceil((100 * (cup - cost)) / (up - cost));
    prove('acct.is-05', ['5%', sales, moves, fixed, ps(cup), ps(cost)], [profit, price, volume, ps(cup - cost), ps(up), ps(100 * (up - cup), 0), ps(5 * (cup - cost), 0), ps(5 * cost, 0), ps(up - cost), enough, 100 - enough], {
      short: [`Take ${$(sales)} of sales, ${$(moves)} of costs that move with volume and ${$(fixed)} of fixed costs`, `so ${$(profit)} of profit`, `takes profit to ${$(price)}`, `takes it to ${$(volume)}`],
    });
  });
  it('06: fewer shares', () => {
    const a = 100 / 50, b = 95 / 45, bought = 50 - 45, price = 30;
    prove('acct.is-06', [100, 95, 50, 45, ps(price, 0)], [ps(a), ps(b), cell(1 - 95 / 100), cell(1 - 45 / 50), pct(b / a - 1, 1), bought, bought * price, pct(a / price, 1)], { short: [`from ${ps(a)} to ${ps(b)}`] });
  });
  it('07: under EBITDA', () => {
    const first = 50 - 10 - 8, second = 50 - 35 - 25;
    prove('acct.is-07', [50, 10, 8, 35, 25, pct(T)], [first, second, first * (1 - T)], { short: [`${$(10)} of D&A and ${$(8)} of interest`, `${$(35)} of D&A and ${$(25)} of interest`, `${$(first)} before tax and ${$(first * (1 - T))} after`, `${$(-second)} in the red`], follow: [`so ${$(50 - 25)} is left`] });
    expect(50 / 25).toBe(2);
    expect(50 / 8).toBeGreaterThan(6);
  });
  it('08: fixed costs', () => {
    const sales = 100, moves = 40, fixed = 45, ebit = (s: number) => s - moves * (s / sales) - fixed, a = ebit(100), b = ebit(90), c = ebit(81), strength = (s: number) => (s * (1 - moves / sales)) / ebit(s);
    prove('acct.is-08', [sales, moves, fixed, '10%', '1%', 6, 900, 1000], [a, 90, 36, b, pct(1 - b / a), pct(strength(100) / 100), strength(100), strength(90), pct(1 - c / b), 100 - 90, a - 10, pct(10 / a), b - 6], {
      short: [`had ${$(sales)} of sales, ${$(moves)} of costs that move with volume and ${$(fixed)} that are fixed`, `the fixed costs stay at ${$(fixed)}`, `so ${$(a)} of EBIT. Sales drop to ${$(90)}, the first group drops to ${$(moves * 0.9)}`, `EBIT is ${$(b)}`, `${pct(1 - b / a)} lower`],
      follow: [`the whole ${$(100 - 90)} comes out of EBIT`, `from ${$(a)} to ${$(a - 10)}, which is ${pct(10 / a)}`, `from ${$(b)} to ${$(b - 6)}, a fall of two thirds`],
    });
    expect((1 - b / a) / 0.1).toBeCloseTo(4, 10);
  });
});

describe('balance sheet', () => {
  it('01: a first day', () => {
    const owners = 60, bank = 40, equipment = 70, earned = 10;
    prove('acct.bs-01', [owners, bank, equipment, earned], [owners + bank - equipment, owners + bank, owners + bank + earned, owners + earned], { full: [`Assets are now ${$(owners + bank + earned)}`, `has grown to ${$(owners + earned)}`] });
  });
  it('02: a house', () => {
    prove('acct.bs-02', ['$400,000', '$100,000', 10], [`$${plain(400_000 - 100_000, 0)}`], { short: [`borrows ${$(10)}, cash and debt both go up ${$(10)}`] });
  });
  it('03: the missing $30m', () => {
    const open = 300, close = 310, net = 40, dividends = 10, buyback = 25, stock = 5;
    expect(open + net - dividends - buyback + stock).toBe(close);
    prove('acct.bs-03', [open, close, net, dividends, buyback, stock, '$10', '$40'], [open + net - close, '$30'], { short: [`start at ${$(open)}, add ${$(net)} of net income, take off ${$(dividends)} of dividends and ${$(buyback)} of buybacks, and add ${$(stock)} of stock`, `gets you to ${$(close)}`] });
  });
  it('04: retained earnings', () => {
    const cash = 20, inventory = 50, paidIn = 50, kept = 500;
    prove('acct.bs-04', [cash, inventory, paidIn, kept], [paidIn + kept - cash - inventory, paidIn + kept]);
  });
  it('05: below zero', () => {
    prove('acct.bs-05', [100, 150, 400, 200, 260], [150 - 400, 200 - 260], { full: [`Equity is now ${$(150 - 400)}`, `Equity is ${$(200 - 260)}`] });
  });
  it('06: books against market', () => {
    const book = 180 + 90 + 80 - 50, market = 2000;
    prove('acct.bs-06', [180, 90, 80, 50, market, 100, 200], [book, market / 100, market - book], { full: [`That is ${$(book)}`, `is ${market / 100} times earnings`] });
    expect(market / book).toBeCloseTo(6.67, 2); // "almost seven times book"
  });
  it('07: out by $14m', () => {
    const gap = 14;
    prove('acct.bs-07', [gap, 54, 45], [gap / 2], { short: [`moved by ${$(gap)}`, `moved by ${$(gap / 2)}`] });
    expect((54 - 45) % 9).toBe(0);
    expect(gap % 9).not.toBe(0);
  });
  it('08: three stakes', () => {
    const income = 40, dividend = 10, share = 0.3, earned = run('equity-method', { share, income, dividend }, 1), paid = run('equity-method', { share, income, dividend }, 2);
    prove('acct.bs-08', ['5%', pct(share), '80%', income, dividend, '20%', '50%', '15%', '100%'], [0.05 * dividend, earned('is.otherIncome'), paid('bs.cash'), earned('bs.investments') + paid('bs.investments'), 0.2 * income], {
      full: [`${$(share * income)} of income on one line`, `The ${$(share * dividend)} of dividends is cash`, `the other ${$(share * (income - dividend))}`, `${$(0.2 * income)} taken out`],
    });
  });
});

describe('cash flow statement', () => {
  it('01: one year', () => {
    const start = 50, net = 40, dep = 15, unpaid = 10, equipment = 25, loan = 20, dividends = 10, cfo = net + dep - unpaid, cff = loan - dividends, change = cfo - equipment + cff;
    prove('acct.cf-01', [start, net, dep, unpaid, equipment, loan, dividends, 2027], [cfo, cff, change, start + change], { full: [`Cash from operations | ${cfo}`, `Change in cash | ${change}`, `ends the year with ${$(start + change)}`] });
  });
  it('02: breaking even and losing cash', () => {
    const dep = 12, stock = 3, equipment = 10, loan = 8, cfo = 0 + dep + stock;
    prove('acct.cf-02', [dep, stock, equipment, loan, '30%'], [cfo, cfo - equipment - loan], { full: [`operations bring in ${$(cfo)}`, `Cash falls by ${$(equipment + loan - cfo)}`] });
  });
  it('03: the same profit', () => {
    prove('acct.cf-03', [30, 45, 5, 10, 25], [45 - 10, 5 - 25], { full: [`pay down debt with ${$(45 - 10)}`, `had to find ${$(25 - 5)}`] });
  });
  it('04: a profit and no cash', () => {
    const fall = 20 + 12 - 10 - 4;
    prove('acct.cf-04', [10, 4, 20, 12, 8, 5], [fall, 10 - 8], { short: [`earns ${$(10)} and adds back ${$(4)} of depreciation, but receivables and inventory grow by ${$(20)} and it buys ${$(12)}`, `Cash falls by ${$(fall)}`], full: [`shows a ${$(10 - 8)} profit`, `Alder is ${$(8)} out of pocket`] });
    expect(5).toBeLessThan(8);
  });
  it('05: two losses', () => {
    const one = { loss: -20, paper: 25, advance: 15, equipment: -10, shares: 0 }, two = { loss: -20, paper: 5, advance: 0, equipment: -5, shares: 30 }, cfo = (c: typeof one) => c.loss + c.paper + c.advance, change = (c: typeof one) => cfo(c) + c.equipment + c.shares;
    const burn = -(cfo(two) + two.equipment);
    prove('acct.cf-05', [20, 25, 5, 15, 0, 10, 30], [cfo(one), cfo(two), change(one), change(two), burn, (30 / burn) * 12], { follow: [`it has ${(30 / burn) * 12} months`], full: [`burned ${$(burn)}, ${$(-cfo(two))} in operations and ${$(5)} on equipment`], trap: [`raises ${$(30)} and burns ${$(burn)}`] });
    expect(change(one)).toBe(change(two));
  });
  it('06: where things go', () => {
    prove('acct.cf-06', [8, 10, 5, 18, 2027], [10 + 5], { full: [`in financing, ${$(10 + 5)} in all`] });
  });
  it('07: nine numbers', () => {
    const net = 50, dep = 20, stock = 5, rec = 12, inv = 3, pay = 4, equipment = 30, debt = 10, dividends = 8, cfo = net + dep + stock - rec + inv + pay, cff = debt + dividends, change = cfo - equipment - cff;
    const running = [net, dep, stock, -rec, inv, pay, -equipment, -debt, -dividends].map(((sum) => (n: number) => (sum += n))(0));
    expect(running.at(-1)).toBe(change);
    const assets = change + rec - inv + (equipment - dep), equity = net + stock - dividends;
    expect(assets).toBe(pay - debt + equity);
    prove('acct.cf-07', [net, dep, stock, rec, inv, pay, equipment, debt, dividends], [...running, cfo, cff, change, change + 2 * rec, change - stock, change + cff, equipment - dep, assets, equity], {
      short: [`${$(net)} of net income, plus ${$(dep)} of depreciation and ${$(stock)} of stock pay, less ${$(rec)} for receivables, plus ${$(inv)} for inventory and ${$(pay)} for payables`, `Investing is ${$(equipment)} out`, `${$(debt)} of debt and ${$(dividends)} of dividends`, `${$(cfo)} less ${$(equipment)} less ${$(cff)} leaves`, `up by ${$(change)}`, `That’s ${$(cfo)}`, `${$(cff)} out`, `leaves ${$(change)}`],
      follow: [`covered the ${$(cff)} paid to lenders and shareholders with ${$(change)} to spare`, `cash up ${$(change)}, receivables`, `${$(cfo - equipment)}: ${$(cfo)} from operations less ${$(equipment)}`, `so ${$(assets)}`, `equity up ${$(equity)}`, `Also ${$(assets)}`],
      options: [`went up by ${$(change)}`, `went up by ${$(change + 2 * rec)}`, `went up by ${$(change - stock)}`, `went up by ${$(change + cff)}`],
    });
  });
  it('08: two kinds of free cash flow', () => {
    const ebit = 72, interest = 8, da = 35, wc = 3, capex = 50, tax = (ebit - interest) * T, cfo = ebit - interest - tax + da - wc, toAll = ebit * (1 - T) + da - wc - capex;
    prove('acct.cf-08', [80, capex, 20, ebit, interest, da, wc, pct(T), '$80,000', '$50,000'], [cfo, cfo - capex, tax, ebit * T, toAll, toAll - (cfo - capex), `$${plain(80_000 - 50_000, 0)}`], { short: [`spends ${$(capex)} on equipment`, `free cash flow is ${$(cfo - capex)}`], full: [`The ${$(interest * (1 - T))} between them`] });
    expect(toAll - (cfo - capex)).toBeCloseTo(interest * (1 - T), 10);
  });
  it('09: selling a warehouse', () => {
    const gain = run('sale-at-gain', { book: 60, gain: 40 }), loss = run('sale-at-loss', { book: 60, loss: 15 });
    prove('acct.cf-09', [100, 60, 45, pct(T)], [100 - 60, gain('is.netIncome'), gain('cf.cfo'), gain('cf.cfi'), gain('cf.change'), 60 - 45, loss('is.netIncome'), loss('cf.change'), 15 * T], {
      short: [`the whole ${$(gain('cf.cfi'))} in investing`, `a ${$(100 - 60)} gain`, `pre-tax income is up ${$(100 - 60)} and net income`, `start with that ${$(gain('is.netIncome'))}, take the ${$(100 - 60)} gain out`, `cash is up ${$(gain('cf.change'))}, PP&E`, `equity is up ${$(gain('bs.equity'))}`, `net income is up ${$(gain('is.netIncome'))}`, `Cash is up ${$(gain('cf.change'))}`, `PP&E is down ${$(-gain('bs.ppe'))}`, `both sides are up ${$(gain('bs.assets'))}`],
      full: [`is ${$(gain('cf.cfo'))}, and that is the tax`],
      follow: [`there’s a ${$(60 - 45)} loss`, `Net income falls by ${$(-loss('is.netIncome'))}`, `Cash is up ${$(loss('cf.change'))}`, `saves ${$(15 * T)} of tax`],
    });
  });
  it('10: what fills the gap', () => {
    const net = 50, cfo = 2 * net;
    for (const [dep, stock, late] of [[50, 0, 0], [10, 40, 0], [10, 0, 40]]) {
      expect(net + dep + stock + late).toBe(cfo);
      expect(cfo - dep - stock - late).toBe(net);
    }
    prove('acct.cf-10', [net, 0, 10, 40], [cfo]);
  });
  it('11: three directions', () => {
    prove('acct.cf-11', [60, 90, 40, 30, 50, 15], [60 - 90 + 40, -30 + 50 - 15], { short: [`brings in ${$(60)}`, `putting ${$(90)} into`, `raised ${$(40)} from`, `with ${$(60 - 90 + 40)} more cash`], follow: [`went up by ${$(-30 + 50 - 15)}`] });
    expect(60 / 90).toBeCloseTo(2 / 3, 10);
  });
});

describe('linking the statements', () => {
  it('01: one year, line by line', () => {
    const net = 30, dep = 10, capex = 25, loan = 15, dividend = 5, cash = net + dep - capex + loan - dividend, ppe = capex - dep;
    expect(cash + ppe).toBe(loan + net - dividend);
    prove('acct.link-01', [net, dep, capex, loan, dividend], [cash, ppe, cash + ppe, net - dividend], { full: [`${net} + ${dep} - ${capex} + ${loan} - ${dividend} = ${cash}`, `Assets | ${cash + ppe}`] });
  });
  it('02: building cash flow from two balance sheets', () => {
    const was = { cash: 20, rec: 30, ppe: 100, pay: 25, debt: 50, stock: 40, kept: 35 }, now = { cash: 27, rec: 38, ppe: 115, pay: 30, debt: 60, stock: 40, kept: 50 }, net = 21, dep = 12;
    for (const s of [was, now]) expect(s.cash + s.rec + s.ppe).toBe(s.pay + s.debt + s.stock + s.kept);
    const d = Object.fromEntries(Object.keys(was).map((k) => [k, now[k as keyof typeof now] - was[k as keyof typeof was]])) as typeof was;
    const cfo = net + dep - d.rec + d.pay, capex = d.ppe + dep, dividends = net - d.kept, cff = d.debt - dividends;
    expect(cfo - capex + cff).toBe(d.cash);
    prove('acct.link-02', [...Object.values(was), ...Object.values(now), net, dep], [...Object.values(d), cfo, capex, dividends, cff], { full: [`${net} + ${dep} - ${d.rec} + ${d.pay} = ${cfo}`, `was ${$(capex)}`, `so ${$(dividends)} was paid`, `${cfo} - ${capex} + ${cff} = ${d.cash}`] });
  });
  it('03: a factory bought with debt', () => {
    const day = run('factory-with-debt'), year = run('factory-with-debt', {}, 1), own = run('buys-factory', { cost: 100, life: 10 }, 1);
    prove('acct.link-03', [pct(T), '10%', 10], [day('bs.ppe'), year('is.preTax'), year('is.netIncome'), year('cf.change'), year('bs.ppe'), own('is.netIncome'), own('cf.change')], {
      short: [`PP&E is down ${$(-year('bs.ppe'))}`, `The loan brings in ${$(day('bs.debt'))}`, `PP&E and debt are both up ${$(day('bs.debt'))}`, `pre-tax income is down ${$(-year('is.preTax'))} and net income is down ${$(-year('is.netIncome'))}`, `cash is down ${$(-year('cf.change'))}`, `assets are down ${$(-year('bs.assets'))}`],
      follow: [`gave up ${$(day('bs.debt'))} of cash`, `so ${$(10 - year('cf.change'))} in total`, `Net income is down ${$(-own('is.netIncome'))}`, `cash is up ${$(own('cf.change'))}`],
    });
    expect(day('cf.change')).toBe(0);
  });
  it('04: the factory fails', () => {
    const off = run('factory-with-debt', {}, 2), two = total('factory-with-debt', {}, 2);
    prove('acct.link-04', [100, 10, 0, pct(T)], [90, off('is.netIncome'), off('cf.cfo'), off('cf.change'), off('bs.assets'), 15, 5, two('is.netIncome')], {
      short: [`takes ${$(-off('cf.cff'))} out under financing`, `Debt is down ${$(-off('bs.debt'))}`, `on the books at ${$(90)}`, `add the ${$(90)} back`, `the factory ${$(90)}, so assets`, `retained earnings ${$(-off('is.netIncome'))}`, `a ${$(90)} write-off, and net income falls by ${$(-off('is.netIncome'))}`, `operations are up ${$(off('cf.cfo'))}`, `cash is down ${$(-off('cf.change'))}`, `assets fall by ${$(-off('bs.assets'))}`],
      full: [`net income is down ${$(-two('is.netIncome'))} and cash is down ${$(-two('cf.change'))}`],
      follow: [`the ${$(90 * T)} of tax savings`],
    });
    expect(off('cf.change') - 90 * T).toBe(-100);
  });
  it('05: a dividend and a buyback', () => {
    const shares = 50, price = 40, paid = 50, net = 100, bought = paid / price, left = shares - bought, value = shares * price;
    prove('acct.link-05', [paid, shares, ps(price, 0), net, '1%'], [value, ps(paid / shares), bought, left, ps(net / shares), ps(net / left), ps((value - paid) / shares, 0), ps(paid / shares, 0), ps(paid * 0.01 * 1e6, 0)], {
      full: [`Share price afterward | ${ps((value - paid) / shares, 0)} | ${ps((value - paid) / left, 0)}`],
      follow: [`On ${$(paid)}, that’s up to ${ps(paid * 0.01 * 1e6, 0)}`],
    });
    expect(run('dividend-paid', { amount: 50 })('bs.equity')).toBe(run('buyback', { amount: 50 })('bs.equity'));
  });
  it('06: cash, later, or shares', () => {
    const now = run('cash-cost', { amount: 10 }), later = run('accrued-wages', { amount: 10 }), paid = total('accrued-wages', { amount: 10 }), stock = run('stock-pay', { amount: 10 });
    for (const w of [now, later, stock]) expect(w('is.netIncome')).toBe(-7.5);
    expect(later('cf.change')).toBe(stock('cf.change'));
    expect(paid('cf.change')).toBe(now('cf.change'));
    prove('acct.link-06', [10, 0, pct(T)], [now('is.netIncome'), later('cf.change')], { short: [`it’s a ${$(10)} expense`, `leaves a ${$(10)} liability`, `net income falls by ${$(-now('is.netIncome'))}`, `cash falls by ${$(-now('cf.change'))}`, `cash goes up by ${$(later('cf.change'))}`] });
  });
  it('07: shares for debt', () => {
    const debt = 100, rate = 0.08, price = 20, net = 60, shares = 40, saved = debt * rate * (1 - T), more = debt / price, cheap = run('buy-debt-at-discount', { amount: 100, discount: 0.2 });
    prove('acct.link-07', [debt, pct(rate), ps(price, 0), net, shares, 80], [debt * rate, saved, ps(net / shares), net + saved, shares + more, ps((net + saved) / (shares + more)), pct(net / shares / price, 1), pct(rate * (1 - T)), 20, cheap('is.netIncome')], {
      short: [`shows ${$(debt)} in from the shares and ${$(debt)} out for the debt`, `debt is down ${$(debt)}, equity is up ${$(debt)}`, `At ${pct(rate)}, that adds`, `${$(debt * rate)} to pre-tax income and ${$(saved)} to net income`],
      follow: [`books a ${$(100 - 80)} gain, so net income is up ${$(cheap('is.netIncome'))}`],
    });
  });
  it('08: four things at once', () => {
    const cost = 40, price = 60, owed = price / 2, pre = price - cost, net = pre * (1 - T), cash = net - owed + cost;
    expect(cash).toBe(owed - pre * T); // what customers paid, less the tax
    expect(cash + owed).toBe(cost + net);
    prove('acct.link-08', [cost, price, pct(T)], [owed, pre, net, cash, cash + owed, pre * T, cost - owed], { follow: [`Receivables fall by ${$(owed)} and payables by ${$(cost)}, so cash from operations is down ${$(cost - owed)}`, `owes ${$(cost)} and holds ${$(cash)}`], short: [`Revenue is ${$(price)} and cost of goods sold is ${$(cost)}`, `Payables are up ${$(cost)}`, `pre-tax income is ${$(pre)} and net income is ${$(net)}`, `start with ${$(net)}, take off the ${$(owed)} customers still owe, and add the ${$(cost)}`, `cash is up ${$(cash)} and receivables ${$(owed)}`, `retained earnings ${$(net)}`, `Cash is up ${$(cash)}`, `which is ${$(cash + owed)}`, `which is also ${$(cost + net)}`], full: [`so cash is about to fall by ${$(cost - owed)}`, `it will be up ${$(net)} in total`] });
  });
  it('09: a seller loan', () => {
    prove('acct.link-09', [30], [], { short: [`costs ${$(30)} and the seller lends all of it, buildings are up ${$(30)} and debt is up ${$(30)}`] });
  });
  it('10: working backwards', () => {
    const net = 40, dep = 15, ppe = 25, debt = -30, capex = ppe + dep, cash = net + dep - capex + debt;
    expect(cash).toBe(debt + net - ppe);
    prove('acct.link-10', [net, dep, ppe, debt, 20], [capex, net + dep, cash, debt + net, 20 + cash], { short: [`rose by ${$(ppe)} in a year with ${$(dep)} of depreciation`, `Take off the ${$(capex)} and the ${$(-debt)} of debt it repaid, and cash is down ${$(-cash)}`, `Equity is up ${$(net)} and debt is down ${$(-debt)}`, `PP&E is up ${$(ppe)}, so cash has to be down ${$(-cash)}`, `total assets are up ${$(debt + net)}`, `Cash fell by ${$(-cash)}`, `spent ${$(capex)} on equipment`, `brought in ${$(net + dep)}`], full: [`${ppe} + ${dep} = ${capex}`, `${net} + ${dep} - ${capex} - ${-debt} = ${cash}`], follow: [`operations would be ${$(20 - dep)} higher and capital spending ${$(20 - dep)} higher`, `It has ${$(20 + cash)} left`, `Equity up ${$(net)}, debt down ${$(-debt)}, PP&E up ${$(ppe)}, so cash is down ${$(-cash)}`, `the ${$(capex)} on equipment`] });
    expect([net + dep - ppe + debt, net + dep - capex, net - capex + debt]).toEqual([0, 15, -30]); // the three wrong options
  });
  it('11: three statements summary', () => {
    const ni = 20, dep = 5, capex = 10, cfo = ni + dep, cash = cfo - capex, ppe = capex - dep;
    prove('acct.link-11', [ni, dep, capex], [cfo, cash, ppe], { full: [`Net income is ${$(ni)}`, `Cash from operations is ${$(cfo)}`, `investing is minus ${$(capex)}`, `cash rises ${$(cash)}`, `PP&E is up ${$(ppe)}`, `assets rise ${$(cash + ppe)}`] });
  });
  it('12: projecting a balance sheet', () => {
    const ar1 = 365 / 365 * 30, perDay2 = 438 / 365, ar2 = perDay2 * 30, diff = ar2 - ar1;
    prove('acct.link-12', [365, 30, 438, 4, 2], [1, ar1, perDay2, ar2, diff], { full: [`${$(1)} a day`, `receivables are ${$(ar1)}`, `(${$(perDay2)} a day)`, `receivables rise to ${$(ar2)}`, `using ${$(diff)} of cash`] });
  });
  it('13: debits and credits', () => {
    prove('acct.link-13', ['$100', 100, 20, 50], [], { short: ['debit cash $100 and credit revenue $100', 'debit cash $100 and credit debt $100'], full: [`Debit cash ${$(100)}, credit debt ${$(100)}`, `Debit wage expense ${$(20)}`], follow: [`Debit inventory ${$(50)}`, `credit accounts payable ${$(50)}`] });
  });
});

describe('depreciation and capital spending', () => {
  it('01: a ten-year machine', () => {
    const end = 1, left = 10 - end; // what it should still sell for after ten years
    prove('acct.da-01', [10, end], [10 / 10, left, '$900,000'], { short: [`you record ${$(10 / 10)} of expense each year`], follow: [`$${plain((left / 10) * 1e6, 0)}. What it should still bring at the end`, `That leaves ${$(left)} to spread over ten years`] });
  });
  it('02: depreciation up $10m', () => {
    const up = run('depreciation-up', { amount: 10 }), books = run('faster-tax-depreciation', { cost: 50, life: 5, share: 1, tax: T }, 1); // the tax return has nothing left to deduct, and the books charge 10
    prove('acct.da-02', [10, pct(T)], [up('is.netIncome'), up('cf.change')], {
      short: [`pre-tax income falls by ${$(-up('is.preTax'))}`, `net income is down ${$(-up('is.netIncome'))}, but we add back the ${$(10)}`, `cash is up ${$(up('cf.change'))} and PP&E is down ${$(10)}`, `net income falls by ${$(-up('is.netIncome'))}`, `cash from operations is up ${$(up('cf.cfo'))}`, `assets are down ${$(-up('bs.assets'))}`, `retained earnings are down ${$(-up('bs.retained'))}`],
      follow: [`Net income still falls by ${$(-books('is.netIncome'))}`, `The ${$(-books('bs.dtl'))} of tax that the books take off hasn’t been saved in cash`],
    });
    expect([books('is.depreciation'), books('is.taxCurrent'), books('cf.change')]).toEqual([10, 0, 0]);
  });
  it('03: a factory bought with cash', () => {
    const day = run('buys-factory', { cost: 50, life: 25 });
    prove('acct.da-03', [50, 25], [50 / 25], { short: [`cash goes down ${$(-day('cf.change'))} and PP&E goes up ${$(day('bs.ppe'))}`], full: [`that is ${$(50 / 25)} of expense a year`] });
    expect(day('is.netIncome')).toBe(0);
  });
  it('04: two ways to spread $100m', () => {
    const cost = 100, life = 5, line = cost / life, fast: number[] = [];
    for (let left = cost, year = 1; year <= life; year++) {
      const d = Math.max((left * 2) / life, left / (life - year + 1));
      fast.push(roundTo(d, 6));
      left -= d;
    }
    let sum = 0;
    const saved = fast.map((d) => roundTo((sum += (d - line) * T), 6));
    expect(fast.reduce((a, b) => a + b, 0)).toBeCloseTo(cost, 10);
    prove('acct.da-04', [cost, 1, 2, 3, 4, 5, 19, 2025, pct(T), pct(2 / life), '80%'], [line, ...fast, ...saved, (cost - line) * T], {
      short: [`For a ${$(cost)} machine`, `adds up to ${$(cost)}`, `straight-line is ${$(line)} a year`, `takes ${$(fast[0])} in the first year`],
      full: [`the company has ${$(Math.max(...saved))} more in the bank`, `the loan would start at ${$((cost - line) * T)} instead of ${$(saved[0])}`],
    });
  });
  it('05: capitalized or expensed', () => {
    const e = run('capitalize-instead', { amount: 30, life: 3 });
    prove('acct.da-05', [30, 0, 1, 2, 3, pct(T)], [30 / 3, e('is.ebitda'), e('is.preTax'), e('is.netIncome'), e('cf.change')], {
      short: [`The cash paid is the same ${$(30)}`, `all ${$(30)} comes off`, `only ${$(30 / 3)} does`, `EBITDA is ${$(e('is.ebitda'))} higher, pre-tax income is ${$(e('is.preTax'))} higher, and net income is ${$(e('is.netIncome'))} higher`, `the other ${$(e('bs.assets') - e('bs.cash'))}`],
      trap: [`pays ${$(-e('cf.change'))} more tax`],
    });
  });
  it('06: spending from two balances', () => {
    const from = 200, to = 230, dep = 25, spent = to - from + dep, sold = 10;
    prove('acct.da-06', [from, to, dep, sold], [from - dep, to - from, spent, spent + sold, to - from - dep], { short: [`from ${$(from)} down to`, `ended at ${$(to)}`, $(spent), `down to ${$(from - dep)}`, `${$(to - from)} plus ${$(dep)}`], follow: [`it spent ${$(spent + sold)}`], options: [$(spent), $(to - from), $(to - from - dep), $(dep)] });
  });
  it('07: running down the equipment', () => {
    const ppe = 200, dep = 40, spend = dep / 2, gap = dep - spend;
    prove('acct.da-07', [ppe, dep, 10, 300, 400], [spend, ppe - 5 * gap, gap * 10], { full: [`after five years it is ${$(ppe - 5 * gap)}`, `is paying ${$(gap * 10)} for a number`] });
    expect(300 / 400).toBe(0.75); // "about three quarters"
  });
  it('08: hidden depreciation', () => {
    const sales = 600, cogs = 400, inside = 25;
    prove('acct.da-08', [90, 30, sales, cogs, inside], [90 + 30, pct((sales - cogs) / sales), pct((sales - cogs + inside) / sales)], { short: [`operating income is ${$(90)} and D&A is ${$(30)}`, `EBITDA is ${$(90 + 30)}`] });
  });
});

describe('working capital', () => {
  it('01: what is tied up', () => {
    prove('acct.wc-01', [40, 30, 25], [40 + 30 - 25], { short: [`with ${$(40)} of receivables, ${$(30)} of inventory and ${$(25)} of payables`, `${$(40 + 30 - 25)} is tied up`] });
  });
  it('02: up and down', () => {
    prove('acct.wc-02', [12, 4, 3, '$20'], [-12 + 4 - 3], { follow: [`falls by ${$(12 - 4 + 3)}`] });
  });
  it('03: collecting', () => {
    const paid = run('credit-sale', { amount: 20 }, 1);
    prove('acct.wc-03', [20, 0, 2], [paid('cf.cfo'), 20 - 2], { short: [`receivables fall by ${$(-paid('bs.receivables'))}`, `cash is up ${$(paid('cf.change'))} and receivables are down ${$(-paid('bs.receivables'))}`, `goes up by ${$(paid('cf.cfo'))}`], follow: [`you collect ${$(20 - 2)}`] });
    expect([paid('is.netIncome'), paid('bs.assets')]).toEqual([0, 0]);
  });
  it('04: a supermarket', () => {
    const day = 365 / 365, cost = 0.8, stock = 10 * cost, owed = 40 * cost, wc = stock - owed;
    prove('acct.wc-04', [365, cost, 10, 40], [day, stock, owed, wc, wc / 2], { full: [`That is ${$(wc)}`, `another ${$(-wc)} comes in`, `${$(-wc / 2)} has to go back out`] });
  });
  it('05: fifteen more days', () => {
    const later = run('customers-pay-later', { revenue: 365, days: 15 });
    prove('acct.wc-05', [365, 40, 55, '8%'], [365 / 365, 55 - 40, 0.08 * 15], { short: [`Receivables go from ${$(40)} to ${$(55)}`, `is ${$(365 / 365)} a day`, `means ${$(55 - 40)} more sitting`, `is ${$(55 - 40)} lower that year`, `about ${$(-later('cf.change'))}`], follow: [`8% of ${$(55 - 40)}`, `${$(0.08 * 15)} of interest`], options: [`about ${$(15)} lower`, `about ${$(55)} lower`, `about ${$(1)} lower`] });
  });
  it('06: the cycle', () => {
    const stock = 60, collect = 45, pay = 30, cycle = stock + collect - pay;
    prove('acct.wc-06', [cycle, stock, collect, pay, 0, 1, 10, 40], [stock + collect], { short: [`is ${cycle} days`], full: [`${stock} + ${collect} - ${pay} = ${cycle}`] });
    expect(40 - 7).toBeGreaterThan(31); // "over a month"
  });
  it('07: a toy maker', () => {
    const spent = [30, 50, 20, 0], got = [0, 10, 15, 135], cost = spent.reduce((a, b) => a + b), price = got.reduce((a, b) => a + b);
    let cash = 0;
    const soFar = spent.map((s, i) => (cash += got[i] - s));
    expect(Math.min(...soFar)).toBe(-75);
    expect(soFar.at(-1)).toBe(price - cost);
    prove('acct.wc-07', [...spent, ...got], [cost, price, ...soFar], { full: [`cost ${$(cost)} to make and sell for ${$(price)}`, `makes ${$(price - cost)} on the season, and in November it is ${$(75)} down`] });
  });
  it('08: a customer fails', () => {
    const lost = run('bad-debts', { owed: 200, share: 0.025 }), estimate = run('bad-debts', { owed: 200, share: 0.04 }), used = run('bad-debts', { owed: 200, share: 0.04 }, 1);
    prove('acct.wc-08', [5, 200, '4%', '3%', pct(T)], [lost('is.netIncome'), lost('cf.change'), estimate('is.ebitda'), 200 - 8, 200 * (0.04 - 0.03)], {
      follow: [`from 4% to 3% on ${$(200)} of receivables adds ${$(roundTo(200 * (0.04 - 0.03), 6))} to pre-tax income`], short: [`it’s a ${$(5)} expense`, `the ${$(5)} is added back`, `receivables are down ${$(-lost('bs.receivables'))}`, `both fall by ${$(5)}`, `net income falls by ${$(-lost('is.netIncome'))}`, `cash is up ${$(lost('cf.change'))}`, `equity is down ${$(-lost('bs.equity'))}`],
      full: [`records ${$(-estimate('is.ebitda'))} of`],
    });
    expect(lost('bs.receivables')).toBe(-5);
    expect([used('is.netIncome'), used('bs.assets')]).toEqual([0, 0]);
  });
  it('09: the cost of growing', () => {
    const sales = 200, wc = 0.15, margin = 0.05, at = (g: number) => ({ profit: sales * (1 + g) * margin, needs: sales * g * wc }), rows = [0.25, 0.5, 1].map(at), double = at(1);
    const limit = margin / (wc - margin);
    expect(limit).toBeCloseTo(0.5, 10);
    prove('acct.wc-09', [sales, 15, 5, pct(wc), pct(margin), '25%', '100%', '10%', '$0.15', '$0.05'], [2 * sales, pct(limit), ...rows.flatMap((r) => [r.profit, r.needs, r.profit - r.needs]), 0.1 * 2 * sales], {
      short: [`from ${$(sales)} to ${$(2 * sales)}`, `another ${$(double.needs)} for inventory and receivables, and it earns ${$(double.profit)}`, `${$(double.needs - double.profit)} short`, `about ${pct(limit)} a year`],
      follow: [`it has ${$(sales)} of sales and ${$(sales * wc)} of working capital, and earns 5 cents`, `need ${$(0.1 * 2 * sales)} at ${$(2 * sales)} of sales`, `That’s ${$(0.1 * 2 * sales - sales * wc)} more, and it earns ${$(double.profit)}`],
    });
  });
  it('10: a good December', () => {
    prove('acct.wc-10', [20, 31, 1, 30], [30 + 20], { full: [`payables are ${$(20 * 1)} higher`] });
  });
});

describe('accruals and revenue timing', () => {
  it('01: one job, two dates', () => {
    prove('acct.accrual-01', [10, 6, 0, 30, 3], [10 - 6]);
  });
  it('02: a year of software, a year at the gym', () => {
    const sold = run('subscription', { amount: 12, months: 1 }), half = run('subscription', { amount: 12, months: 6 });
    prove('acct.accrual-02', [12, 1, 2, '$600'], [ps(600 / 12, 0), ps(600 / 2, 0), half('bs.deferredRevenue')], {
      short: [`pays ${$(12)} up front`, `Cash goes up ${$(12)}`, `so ${$(sold('is.revenue'))} moves out of deferred revenue`],
      follow: [`Cash falls by ${$(half('bs.deferredRevenue'))}, and so does deferred revenue`, `The ${$(half('is.revenue'))} of revenue already counted stays`],
    });
    expect(sold('bs.deferredRevenue')).toBe(12 - 1);
  });
  it('03: a contract signed in October', () => {
    const year = 30 / 3, first = (year * 3) / 12, revenue = [first, year, year, 30 - first - 2 * year], cash = [year, year, year, 0];
    let deferred = 0;
    const left = cash.map((c, i) => (deferred += c - revenue[i]));
    expect(revenue.reduce((a, b) => a + b)).toBe(30);
    expect(left).toEqual([7.5, 7.5, 7.5, 0]);
    prove('acct.accrual-03', [30, 1, 2, 3, 4, 31, 0], [year, ...revenue, ...left, 30 - year, 30 - first], {
      follow: [`Revenue is still ${$(first)}`, `there’s a ${$(first)} asset`, `All ${$(year)} is there`, `${$(first)} comes through net income and ${$(year - first)} through the rise`], short: [`months of a ${$(year)} year`, `collected ${$(year)}`, `${$(first)} of revenue`, `the other ${$(year - first)} is deferred revenue`, `The remaining ${$(30 - year)}`],
      full: [`it would show ${$(30 - first)}`],
      options: [`${$(first)} of revenue and ${$(year - first)} of deferred revenue`],
    });
  });
  it('04: insurance and wages', () => {
    const used = run('prepaid-insurance', { amount: 12, months: 3 }, 1), wages = run('accrued-wages', { amount: 8 }, 1);
    prove('acct.accrual-04', [12, 8, 1, 5], [12 + used('bs.prepaid')], { full: [`${$(12 / 12)} of it is used up`, `At the end of March, ${$(12 + used('bs.prepaid'))} is still there`, `In January cash falls by ${$(-wages('cf.change'))}`] });
    expect(wages('is.netIncome')).toBe(0);
  });
  it('05: a travel site', () => {
    const room = 200, fee = 30, sold = 1000, keep = fee / room, agent = run('marketplace-net', { sales: sold, fee: keep });
    prove('acct.accrual-05', [ps(room, 0), ps(fee, 0), sold, 2, 0, '100%'], [ps(room - fee, 0), pct(keep), agent('is.revenue'), sold * (1 - keep), 2 * agent('is.revenue'), 2 * sold], { follow: [`a liability of ${ps(room - fee, 0)} to the hotel. The ${ps(room - fee, 0)} passes through`], short: [`revenue is ${ps(room, 0)} and cost is ${ps(room - fee, 0)}`, `in one case and ${pct(keep)} in the other`], full: [`One is worth ${$(2 * agent('is.revenue'))} and the other $2bn`] });
  });
  it('06: a lawsuit', () => {
    const settled = run('lawsuit', { expected: 20, extra: 5 }, 1);
    prove('acct.accrual-06', [50, 20, 5], [20 + 5], { full: [`Cash falls by ${$(20 + 5)}`, `only the extra ${$(-settled('is.preTax'))} is an expense`] });
  });
});

describe('inventory', () => {
  it('01: buys, then sells', () => {
    const cost = 50, price = 80, buys = run('inventory-cash', { cost, price }), sells = run('inventory-cash', { cost, price }, 1), both = total('inventory-cash', { cost, price });
    expect(both('is.netIncome')).toBe(both('cf.change'));
    prove('acct.inv-01', [cost, price, 0, pct(T)], [sells('is.preTax'), sells('is.netIncome'), sells('cf.change'), price - cost - (price - cost) * T + cost - price, price / 2, cost / 2, cost * (1 - T), price * (1 - T)], {
      short: [`inventory is up ${$(buys('bs.inventory'))}`, `revenue is ${$(price)} and cost of goods sold is ${$(cost)}`, `inventory is down ${$(-sells('bs.inventory'))}`, `pre-tax income is ${$(sells('is.preTax'))} and net`, `start with ${$(sells('is.netIncome'))} and add back the ${$(cost)} drop`, `Cash is down ${$(-buys('cf.change'))}`, `net income is ${$(sells('is.netIncome'))}`, `cash is up ${$(sells('cf.change'))}`, `equity is up ${$(sells('bs.equity'))}`],
      follow: [`Net income is the same ${$(sells('is.netIncome'))}`, `The other ${$(cost / 2)} stays`, `cash falls by ${$(-(sells('is.netIncome') + cost - price))}`, `Revenue is ${$(price / 2)} and cost of goods sold is ${$(cost / 2)}`],
    });
  });
  it('02: two lamps', () => {
    const gap = run('lifo-instead', { gap: 20 }), fifo = 20 - 10, lifo = 20 - 14;
    prove('acct.inv-02', ['$10', '$14', '$20', pct(T)], [gap('is.preTax'), gap('cf.change'), ps(fifo, 0), ps(lifo, 0), ps(fifo * T), ps(lifo * T), ps((fifo - lifo) * T, 0)], { short: [`its cost is ${$(20)} higher`, `pre-tax income is ${$(-gap('is.preTax'))} lower and it saves ${$(gap('cf.change'))} of tax`] });
  });
  it('03: last year’s coats', () => {
    const down = run('inventory-write-down', { cost: 50, loss: 20, extra: 5 }), sold = run('inventory-write-down', { cost: 50, loss: 20, extra: 5 }, 1);
    prove('acct.inv-03', [50, 30, 35, pct(T), '$500', '$300'], [50 - 30, down('is.netIncome'), down('cf.change'), 35 - 30, sold('is.netIncome'), sold('cf.change'), '$200'], {
      short: [`writes the coats down by ${$(50 - 30)}`, `add the ${$(50 - 30)} back`, `inventory is down ${$(50 - 30)}`, `falls by ${$(50 - 30)} and net income by ${$(-down('is.netIncome'))}`, `cash is up ${$(down('cf.change'))} if the tax deduction comes now`, `inventory is down ${$(50 - 30)}, cash is up ${$(down('cf.change'))} and equity is down ${$(-down('bs.equity'))}`],
      follow: [`A ${$(35 - 30)} profit before tax`, `write-down was ${$(35 - 30)} too big`, `${$(sold('is.netIncome'))} after, and ${$(sold('cf.change'))} of cash`],
    });
  });
  it('04: days on the shelf', () => {
    const days = 60, was = days * 1, now = was * 1.3, sells = 1.05;
    prove('acct.inv-04', ['30%', '5%', days, 1], [now, sells, Math.round(now / sells), now - was], { full: [`That is ${Math.round(now / sells)} days`, `${$(now - was)} of cash`] });
    expect(now / sells - days).toBeCloseTo(14, 0); // "two more weeks"
  });
  it('05: the LIFO reserve', () => {
    const was = 40, now = 48, change = now - was, stock = 200, cogs = 500, ebitda = 60;
    prove('acct.inv-05', [was, now, stock, cogs, ebitda, 8, pct(T)], [change, change * T, change * (1 - T), now * (1 - T), stock + now, cogs - change, ebitda + change, 8 * change], { short: [`add ${$(now)} to inventory`, `EBITDA would be ${$(change)} higher`, `${$(change)} lower on FIFO`, `${$(change * T)} more tax and ${$(change * (1 - T))} more net income`], full: [`equity would be ${$(now * (1 - T))} higher`, `is ${$(8 * change)} of value`] });
  });
  it('06: making more than it sells', () => {
    const fixed = 100, sold = 10, made = 12.5, each = fixed / made, parked = (made - sold) * each, next = 7.5;
    expect(next + made - sold).toBe(sold);
    prove('acct.inv-06', [fixed, sold, made, next, 0], [ps(fixed / sold, 0), ps(each, 0), sold * each, parked], { short: [`the factory costs ${$(fixed)} a year`, `the whole ${$(fixed)} is an expense`, `each one carries ${ps(fixed / sold, 0)}`, `each carries ${ps(each, 0)}`, `Profit is ${$(parked)} higher`, `Then ${$(sold * each)} is an expense and ${$(parked)} sits in inventory`], full: [`the ${$(parked)} comes out of inventory on top of that year’s own ${$(fixed)}`], follow: [`it’s ${$(fixed - sold * each)} too high as well`] });
  });
});

describe('deferred taxes and losses', () => {
  it('01: a machine written off faster for tax', () => {
    const before = 100, books = 100 / 5, ret = 40, year = run('faster-tax-depreciation', { cost: 100, life: 5, share: 0.4 });
    prove('acct.tax-01', [before, ret, pct(T)], [books, before - books, before - ret, (before - ret) * T, year('bs.dtl')], { follow: [`charged ${$((before - books) * T)} of tax and only ${$((before - ret) * T)} was paid, so ${$(year('bs.dtl'))} goes back`], short: [`a ${$(100)} machine`, `faster for tax: ${$(ret)} in the first year`, `against ${$(books)} in the books`, `That ${$(year('bs.dtl'))} is a deferred tax liability`, `Taxable profit is ${$(ret - books)} lower`, `pays ${$(year('bs.dtl'))} less`], full: [`Tax at 25% | ${(before - books) * T} | ${(before - ret) * T}`] });
    expect((before - books) * T - (before - ret) * T).toBe(year('bs.dtl'));
  });
  it('02: a warranty', () => {
    const now = run('warranty', { amount: 20 }), profit = 100, cost = 20;
    prove('acct.tax-02', [profit, cost, 0, pct(T)], [now('bs.dta'), profit * T, (profit - cost) * T], { short: [`records a ${$(cost)} warranty cost`, `it has a ${$(now('bs.dta'))} deferred tax asset`] });
    expect(profit * T - (profit - cost) * T).toBe(now('bs.dta'));
  });
  it('03: a loss, then a profit', () => {
    const lost = run('net-operating-loss', { loss: 40, profit: 100 }), made = run('net-operating-loss', { loss: 40, profit: 100 }, 1), pays = (loss: number, profit: number) => (profit - Math.min(loss, 0.8 * profit)) * T;
    expect(made('is.taxCurrent')).toBe(pays(40, 100)); // an expense counts as plus on its own line
    prove('acct.tax-03', [40, 100, 0, 200, 2018, '80%', pct(T)], [100 - 40, pays(40, 100), 100 * T, lost('bs.dta'), lost('is.netIncome'), made('is.netIncome'), lost('is.netIncome') + made('is.netIncome'), 0.8 * 100, pays(100, 100), 100 - 80], {
      short: [`last year’s ${$(40)} loss`, `would be ${$(0.8 * 100)} here`, `${$(pays(40, 100))}. It can carry`, `only ${$(60)} is taxed`, `still show ${$(100 * T)} of tax`],
      follow: [`it could use ${$(0.8 * 100)}`, `The other ${$(100 - 80)} is taxed`, `carries ${$(100 - 80)} of losses`, `so it pays ${$(pays(100, 100))}`],
      options: [$(pays(40, 100)), $(100 * T), $(40 * T), $(pays(80, 100))],
    });
  });
  it('04: three tax rates', () => {
    const pre = 100, expense = pre * T - 4 - 5 + 2, later = 6;
    prove('acct.tax-04', [pre, 4, 5, 2, later, '21%', pct(T)], [pre * T, expense, pct(expense / pre), expense - later, pct((expense - later) / pre)], { short: [`Before I put ${pct(expense / pre)} in a forecast`], full: [`made of ${$(expense - later)} paid now and ${$(later)} deferred`] });
  });
  it('05: giving up on old losses', () => {
    const given = run('valuation-allowance', { amount: 50 });
    prove('acct.tax-05', [50, 30, pct(T)], [50 / T], { short: [`net income falls by the full ${$(-given('is.netIncome'))}`], follow: [`net income falls by the whole ${$(-given('is.netIncome'))}`, `it reverses ${$(30)} of this`, `Take the ${$(30)} out`] });
    expect(given('cf.change')).toBe(0);
  });
  it('06: is it debt?', () => {
    const today = [1, 2, 3].reduce((sum, year) => sum + 10 / 1.08 ** year, 0);
    prove('acct.tax-06', [30, 5, 10, 1.08, 2, 3, pct(0.08)], [roundTo(today, 1)], { full: [`worth about ${$(roundTo(today, 1))} today`] });
  });
});

describe('stock-based pay', () => {
  it('01: $10m of shares', () => {
    const paid = run('stock-pay', { amount: 10 });
    prove('acct.sbc-01', [10, 0, 40, 1, 2, pct(T)], [paid('is.netIncome'), paid('cf.change'), 40 / 4], {
      short: [`pre-tax income falls by ${$(-paid('is.preTax'))}`, `add the whole ${$(10)} back`, `common stock is up ${$(10)}`, `net income falls by ${$(-paid('is.netIncome'))}`, `cash is up ${$(paid('cf.change'))}`, `retained earnings are down ${$(-paid('bs.retained'))}, so both sides are up ${$(paid('bs.assets'))}`],
      follow: [`${$(40 / 4)}. The shares are valued`],
    });
    expect([paid('cf.cfo'), paid('cf.cff'), paid('bs.assets')]).toEqual([2.5, 0, 2.5]);
  });
  it('02: two kinds of $100m', () => {
    const shown = 100, stock = 30, times = 10, after = shown - stock;
    prove('acct.sbc-02', [shown, stock, times, 0, '$50,000', '$35,000'], [after, stock * times, shown * times, after * times, `$${plain(50_000 - 35_000, 0)}`], { short: [`${$(shown)} against ${$(after)}`, `worth ${$(stock * times)}`], full: [`shows $${plain(50_000 - 35_000, 0)} more`] });
  });
  it('03: shares out, shares back', () => {
    const net = 80, dep = 30, stock = 50, capex = 40, cfo = net + dep + stock, twin = net + dep, fcf = cfo - capex;
    expect(fcf - stock).toBe(twin - capex); // the same cash is left in both
    prove('acct.sbc-03', [net, dep, stock, capex, 0], [cfo, twin, fcf, twin - capex, 2 * stock], { short: [`${$(stock)} of cash leaves`, `looks ${$(fcf - (twin - capex))} higher`, `If it reports ${$(fcf)}, I’d think of it as ${$(fcf - stock)}`], full: [`Cash from operations | ${cfo} | ${twin}`], follow: [`now costs ${$(2 * stock)}`] });
  });
  it('04: options on 2 million shares', () => {
    const options = 2, strike = 10, price = 25, used = run('option-exercise', { options, strike }), gain = options * (price - strike), back = (options * strike) / price;
    expect(used('is.netIncome')).toBe(0);
    prove('acct.sbc-04', [options, ps(strike, 0), ps(price, 0), '$8', pct(T)], [used('cf.cff'), ps(price - strike, 0), gain, gain * T, options * price, back, options - back, used('cf.cff') + gain * T], {
      short: [`pay the company ${ps(strike, 0)} a share`, `The ${ps(price, 0)} matters`, `common stock goes up by ${$(used('cf.cff'))}`, `which is ${ps(price - strike, 0)} a share`, `deduct that ${$(gain)}`, `so ${$(used('cf.cff'))} of cash comes in`, `or ${$(gain)}`, `saves ${$(gain * T)} of tax`],
      full: [`shares worth ${$(options * price)} and got ${$(options * strike)} for them`, `The ${$(gain * T)} of tax saved shows up in operations`, `Cash is up ${$(used('cf.cff'))}, or ${$(used('cf.cff') + gain * T)} once the tax is saved`],
      follow: [`assuming the ${$(options * strike)} is spent`, `counted ${options - back} million`, `buying back ${back} million`],
    });
  });
  it('05: the price doubles', () => {
    const grant = 40, shares = 2, years = 4, year = grant / years, vests = 2 * grant;
    prove('acct.sbc-05', [grant, shares, pct(T)], [year, vests, vests * T, grant * T, ps(grant / shares, 0), (vests - grant) * T, 2 * year], { short: [`worth ${$(vests)} by then`, `It stays at ${$(year)} a year`, `saves ${$(vests * T)} of tax at a 25% rate, against the ${$(grant * T)}`], full: [`The extra ${$((vests - grant) * T)} lowers tax expense`] });
  });
});

describe('debt, interest and leases', () => {
  it('01: a loan and its first year', () => {
    const day = run('loan-life', { amount: 100, rate: 0.08 }), year = run('loan-life', { amount: 100, rate: 0.08 }, 1), owed = run('accrued-wages', { amount: 8 }); // a cost that is recorded and not yet paid, whatever it is for
    expect([day('is.netIncome'), day('cf.cff'), year('bs.debt'), year('cf.cff')]).toEqual([0, 100, 0, 0]);
    expect(owed('is.netIncome')).toBe(year('is.netIncome'));
    prove('acct.debt-01', [100, '8%', pct(T), 0, '$1,000'], [100 * 0.08, year('is.netIncome'), owed('cf.change'), (100 * 0.08) / 2], {
      short: [`The ${$(100)} isn’t income`, `both go up by ${$(day('bs.debt'))}`, `still ${$(100 + year('bs.debt'))}`, `pre-tax income by ${$(100 * 0.08)}`, `pays ${$(100 * 0.08)} of interest`, `net income by ${$(-year('is.netIncome'))}`, `cash is down ${$(-year('cf.change'))} too`],
      follow: [`still down ${$(-owed('is.netIncome'))}`, `so the ${$(100 * 0.08)} sits on`, `Cash is up ${$(owed('cf.change'))}`, `only ${$(4)} of interest`],
    });
  });
  it('02: a loan payment', () => {
    const pays = 30, interest = 10, down = pays - interest, paid = run('loan-payment', { principal: down, interest }), less = 0.08 * down;
    prove('acct.debt-02', [pays, interest, pct(T), '8%', 0, 45, '$500', '$100'], [down, paid('is.netIncome'), paid('cf.change'), '$400', less, interest - less, pays - (interest - less), 45 / pays, pays * (1 - T), interest * T], {
      short: [`Only the ${$(interest)} of interest`, `takes ${$(-paid('is.netIncome'))} off net income. The other ${$(down)}`, `takes ${$(down)} off the debt`, `By ${$(-paid('is.netIncome'))}`, `So cash falls by ${$(-paid('cf.change'))}`],
      follow: [`owes ${$(down)} less`, `that’s ${$(less)} less`, `so ${$(interest - less)} of the next payment is interest and ${$(pays - (interest - less))} pays the loan down`, `that’s ${45 / pays} times`],
      options: [$(-paid('is.netIncome')), $(pays * (1 - T)), $(-paid('cf.change'))],
    });
    expect([paid('cf.cff'), paid('bs.debt'), paid('bs.assets')]).toEqual([-20, -20, -27.5]);
  });
  const rent = 10, years = 5, rate = 0.08, worth = (n: number) => Array.from({ length: n }, (_, i) => rent / (1 + rate) ** (i + 1)), value = worth(years).reduce((a, b) => a + b);
  it('03: five years of rent', () => {
    const start = run('operating-lease', { rent, years, rate }), year = run('operating-lease', { rent, years, rate }, 1), left = worth(4).reduce((a, b) => a + b);
    expect(start('bs.leases')).toBeCloseTo(value, 2);
    expect(start('bs.rouAsset')).toBe(start('bs.leases'));
    expect(value + year('bs.leases')).toBeCloseTo(left, 2);
    expect([start('is.netIncome'), start('cf.change')]).toEqual([0, 0]);
    prove('acct.debt-03', [rent, 1, 2, 3, 4, 5, pct(rate), 2019, 2022], [...worth(years).map((x) => roundTo(x, 2)), rent * years, roundTo(value, 2), Math.round(value), roundTo(left, 2)], { short: [`adds up to ${$(rent * years)}`, `that’s about ${$(Math.round(value))}`, `about ${$(Math.round(value))} each`], full: [`they are worth ${$(roundTo(left, 2))}`] });
    expect(worth(years).map((x) => roundTo(x, 2)).reduce((a, b) => a + b)).toBeCloseTo(roundTo(value, 2), 10); // the table adds up as printed
  });
  it('04: the same lease, two ways', () => {
    const asset = value / years, costs: number[] = [];
    let owed = value, principal = 0;
    for (let i = 0; i < years; i++) {
      const interest = owed * rate;
      if (!i) principal = rent - interest;
      costs.push(asset + interest);
      owed -= rent - interest;
    }
    expect(owed).toBeCloseTo(0, 8);
    expect(costs.reduce((a, b) => a + b)).toBeCloseTo(rent * years, 8); // "both add up to the $50m that gets paid"
    const one = (x: number) => roundTo(x, 1);
    expect(one(asset) + one(value * rate)).toBeCloseTo(one(costs[0]), 10);
    prove('acct.debt-04', [rent, pct(rate), 0, '75%', '90%', 2019], [one(value), one(asset), one(value * rate), one(costs[0]), one(principal), one(costs[4]), rent * years], { short: [`for the same ${$(rent)} a year, EBITDA is ${$(rent)} higher`], full: [`Total cost this year | 10.0 | ${plain(costs[0], 1)}`, `the other ${$(one(principal))}`], follow: [`Take ${$(rent * years)} of rent over five years, at ${pct(rate)}`, `${$(one(costs[0]))} in the first year and ${$(one(costs[4]))} in the last`] });
    expect(run('operating-lease', { rent, years, rate }, 1)('is.ebitda')).toBe(-rent);
    expect(run('finance-lease', {}, 1)('is.ebitda')).toBe(0);
  });
  it('05: $480m or $500m', () => {
    const face = 500, discount = 0.03, fees = 5, off = face * discount, book = face - off - fees, gap = face - book, slice = gap / 10, coupon = face * 0.06;
    prove('acct.debt-05', [face, 97, '6%', pct(discount), fees, 60], [off, book, gap, slice, coupon, coupon + slice, slice * 5], { short: [`${$(face)} is what it has to pay back`, `climbs to ${$(face)}`, `I’d use the ${$(face)}`, `${$(book)} is the same debt`, `A slice of that ${$(gap)}`], full: [`Interest expense is therefore about ${$(coupon + slice)}`], follow: ['left of the difference', `about ${$(slice * 5)}, as a loss`] });
    expect(100 - 97).toBe(discount * 100);
  });
  it('06: interest while the plant goes up', () => {
    const plant = { cost: 200, rate: 0.1, life: 20 }, builds = run('capitalized-interest', plant), opens = run('capitalized-interest', plant, 1), interest = 20, ebit = 90, old = 10;
    expect([builds('is.netIncome'), builds('cf.cfi'), builds('bs.ppe')]).toEqual([0, -20, 20]);
    const dep = (200 + interest) / 20;
    expect(opens('is.netIncome')).toBe(-(interest + dep) * (1 - T));
    prove('acct.debt-06', [200, interest, 0, ebit, old], [200 + interest, dep, interest + dep, ebit / old, interest + old, ebit / (interest + old)], { short: [`the ${$(interest)} reaches profit later`, `on the books at ${$(200 + interest)}`], full: [`That is ${$(interest + dep)} a year`], follow: [`really paid ${$(interest + old)}`, `looks like ${ebit / old} times`, `so it’s ${ebit / (interest + old)} times`] });
  });
  it('07: sold and rented back', () => {
    const book = 60, price = 100, rentToday = 40, yearly = 8, sold = run('sale-leaseback', { book, gain: price - book, rent: rentToday });
    prove('acct.debt-07', [price, yearly, book, rentToday], [price - book, sold('is.netIncome'), sold('cf.change'), sold('cf.cfo'), sold('bs.assets'), pct(yearly / price), yearly * 8, price - yearly * 8], {
      short: [`on the books at ${$(book)}. That’s a ${$(price - book)} gain`, `the ${$(price)} price`, `pays ${$(yearly)} of rent a year, so EBITDA drops by ${$(yearly)}`, `less ${$(-sold('cf.cfo'))} of tax`, `borrowing ${$(price)} at ${pct(yearly / price)}`, `net income is up ${$(sold('is.netIncome'))} after tax`, `Cash is up ${$(sold('cf.change'))}`],
      full: [`Both sides are up ${$(sold('bs.assets'))}`, `takes ${$(yearly * 8)} off the value`, `The ${$(price - yearly * 8)} between them`],
    });
    expect([sold('cf.cfi'), sold('bs.ppe'), sold('bs.leases'), sold('bs.equity')]).toEqual([100, -60, 40, 30]);
  });
});

describe('goodwill and write-downs', () => {
  it('01: a chain of bakeries', () => {
    const price = 120, things = 70, brand = 30, owes = 10, list = things + brand - owes;
    prove('acct.gw-01', [price, things, brand, owes, 300, 250], [list, price - list, 300 - 250], { short: [`pays ${$(price)} for a chain`, `worth ${$(things)}, the brand is worth ${$(brand)}, and the chain owes ${$(owes)}`, `That’s ${$(list)} of things you can list. The other ${$(price - list)} is goodwill`], follow: [`equity is ${$(300 - 250)} below zero`] });
  });
  it('02: $100m written off', () => {
    const shares = run('goodwill-write-down', { amount: 100 }), assets = run('goodwill-deductible', { amount: 100 });
    prove('acct.gw-02', [100, 0, 15, pct(T), '$10,000', '$6,000'], [assets('is.netIncome'), assets('bs.dta'), '$4,000'], { short: [`Pre-tax income falls by ${$(-shares('is.preTax'))}`, `add the ${$(100)} back`, `are both down ${$(-shares('bs.goodwill'))}`, `falls by the full ${$(-shares('is.netIncome'))}`], full: [`Net income | (100) | (${-assets('is.netIncome')})`, `The ${$(assets('bs.dta'))} of tax`] });
    expect([shares('cf.change'), assets('cf.change'), shares('bs.goodwill'), shares('bs.retained'), assets('bs.retained')]).toEqual([0, 0, -100, -100, -75]);
  });
  it('03: four treatments of $150m', () => {
    const goodwill = 150;
    prove('acct.gw-03', [goodwill, 15, pct(T), 2002], [goodwill / 10, goodwill / 15, (goodwill / 15) * T], { short: [`So ${$(goodwill)} of goodwill`, `take ${$(goodwill / 15)} a year off taxable income`], full: [`${$(goodwill / 10)} a year for ten years`, `at ${pct(T)} saves ${$((goodwill / 15) * T)} of tax a year`] });
  });
  it('04: the test', () => {
    const books = 500, goodwill = 200, off = (today: number) => Math.min(books - today, goodwill);
    prove('acct.gw-04', [books, goodwill, 430, 250, 0, 2026, '3%', '10%'], [off(430), goodwill - off(430), books - 250, off(250), goodwill - off(250)], { short: [`on the books at ${$(books)}, and ${$(goodwill)} of that is goodwill`, `only fetch ${$(430)}`, `writes off ${$(off(430))}, and ${$(goodwill - off(430))} of goodwill is left`], full: [`Write-down | ${off(430)} | ${off(250)}`] });
  });
  it('05: the easier test first', () => {
    const books = 100, sells = 80, off = (cash: number) => (cash >= books ? 0 : books - sells);
    prove('acct.gw-05', [books, sells, 110, 90, 120], [off(110), off(90)], { short: [`comes to ${$(110)}, it covers the ${$(books)}`, `comes to ${$(90)}, the factory fails`, `down to the ${$(sells)}`, `into a ${$(off(90))} charge`], full: [`Write-down | ${off(110)} | ${off(90)}`, `On the books afterward | ${books - off(110)} | ${books - off(90)}`] });
  });
  it('06: a flattering write-off', () => {
    const put = 1000, off = 400, profit = 60;
    prove('acct.gw-06', [put, off, profit, 1, '$600,000', '9%', 20], [put - off, pct(profit / put), pct(profit / (put - off)), pct(20 / 400)], { short: [`invested $1bn and make ${$(profit)} a year`, `Take ${$(off)} off the books, and the same ${$(profit)}`, `that’s ${pct(profit / put)}`, `looks like ${pct(profit / (put - off))}`], follow: [`that’s ${pct(20 / 400)}`] });
  });
  it('07: built or bought', () => {
    const things = 100, brand = 50, net = 15;
    prove('acct.gw-07', [things, brand, net, 0], [things + brand, pct(net / things), pct(net / (things + brand))], { short: [`shows ${$(brand)} more`, `at ${pct(net / (things + brand))} against ${pct(net / things)}`] });
  });
});

describe('adjusted EBITDA', () => {
  it('01: one cost, one gain', () => {
    const shown = 10, lawsuit = 2, insurance = 1, adjusted = shown + lawsuit - insurance;
    prove('acct.qoe-01', [shown, lawsuit, insurance, 8, '$5,000'], [adjusted, (adjusted - shown) * 8], { short: [`reports ${$(shown)}. It paid ${$(lawsuit)} to settle a lawsuit, and it got ${$(insurance)} from`, `Adjusted EBITDA is ${$(adjusted)}`, `is worth ${$((adjusted - shown) * 8)}`] });
  });
  it('02: four add-backs', () => {
    const shown = 5, asks = [0.7, 0.4, 0.3, 0.6], takes = [0.7, 0.4, 0, 0], sum = (xs: number[]) => roundTo(xs.reduce((a, b) => a + b), 6), his = shown + sum(asks), mine = shown + sum(takes);
    prove('acct.qoe-02', [shown, ...asks, 1, 6, '$700,000', '$400,000', '$300,000', '$600,000', '$60,000', '$0'], [sum(asks), sum(takes), his, mine, (his - mine) * 6, mine - 0.06], {
      short: [`So I get to ${$(mine)}, and he says ${$(his)}`, `that’s ${$(roundTo((his - mine) * 6, 6))} of price`],
      follow: [`going out with ${$(mine)} that we can prove than with ${$(his)}`, `I’m at ${$(roundTo(mine - 0.06, 6))}`],
    });
    expect(1 - 0.7).toBeCloseTo(0.3, 10); // what a hired manager costs
  });
  it('03: what the accountants support', () => {
    const shown = 20, cuts = [0.4, 0.6, 0.5], left = roundTo(shown - cuts.reduce((a, b) => a + b), 6);
    prove('acct.qoe-03', [shown, ...cuts, 7, 4, 50, 2, 44], [left, (shown - left) * 7, (shown - left) * 4, 50 - 2 - 44], { short: [`a seller says ${$(shown)}`, `the report says ${$(left)}, then at 7 times that’s ${$((shown - left) * 7)}`], full: [`the buyer has ${$((shown - left) * 4)} less`], follow: [`explain the other ${$(50 - 2 - 44)}`] });
  });
  it('04: one-time, four times', () => {
    const charges = [5, 7, 4, 8], after = [37, 38, 43, 42], average = charges.reduce((a, b) => a + b) / 4, adjusted = after.map((x, i) => x + charges[i]);
    expect(adjusted.at(-1)).toBe(50);
    prove('acct.qoe-04', [...charges, ...after, 1, 2, 3, 4, 8], [average, ...adjusted, 50 - average, average * 8], { follow: [`pay on ${$(50 - average)} today`], short: [`say ${$(charges[0])}, ${$(charges[1])}, ${$(charges[2])} and now ${$(charges[3])}`, `That’s ${$(average)} a year on average, so I’d work from ${$(50 - average)}`, `that’s ${$(average * 8)} less`] });
  });
  it('05: the other direction', () => {
    const list = 8, cuts = [0.3, 0.1, 0.6, 0.3], left = roundTo(list - cuts.reduce((a, b) => a + b), 6);
    prove('acct.qoe-05', [list, ...cuts, 7, '$200,000', '$500,000'], [left, list * 7, left * 7, `$${plain(500_000 - 200_000, 0)}`], { short: [`pays $200,000 for space that would cost $500,000`, `EBITDA is $${plain(500_000 - 200_000, 0)} too high`], full: [`What a buyer would use | ${left}`, `${$(list * 7).replace('m', '')}.0m against ${$(roundTo(left * 7, 6))}`] });
  });
  it('06: savings that are done, and savings that are planned', () => {
    const ebitda = 20, office = 1, plan = 2, missing = (office * 9) / 12, mine = ebitda + missing, theirs = ebitda + office + plan;
    prove('acct.qoe-06', [ebitda, office, plan, 8, '$0', '$250,000'], [office + plan, missing, '$750,000', mine, theirs, mine * 8, theirs * 8, (theirs - mine) * 8], { short: [`The ${$(plan)} is a plan`, 'About $750,000', `puts me at ${$(mine)}, and the seller is at ${$(theirs)}`, `we’re ${$((theirs - mine) * 8)} apart`] });
    expect(3 * 250_000).toBe(missing * 1e6);
  });
  it('07: $50m and $14m', () => {
    const ebitda = 50, once = 8, interest = 10, tax = 6, wc = 12, cfo = ebitda - once - interest - tax - wc;
    prove('acct.qoe-07', [ebitda, once, interest, tax, wc, '30%', '5%'], [cfo, ebitda - cfo, ebitda - cfo - interest - tax], { ask: [`cash from operations is ${$(cfo)}`], short: [`say ${$(interest)} of interest and ${$(tax)} of tax`, `added back ${$(once)}, that’s ${$(once)} of it`, `jumped by ${$(wc)}`, `trusting the ${$(ebitda)}`, `the other ${$(ebitda - cfo)} went`, `That leaves ${$(ebitda - cfo - interest - tax)}`], full: [`Cash from operations | ${cfo}`] });
  });
});

const amount = (cell: string) => {
  const m = /^(\()?\$?([\d,]+(?:\.\d+)?)m?\)?$/.exec(cell.replace(/\*\*/g, '').trim());
  return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) : undefined;
};
/** The tables of an explanation, row by row, with the label first and the header left out. */
const tablesOf = (id: string) => all.find((q) => q.id === `acct.${id}`)!.full.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1').split('\n\n').filter((block) => block.startsWith('|'))
  .map((table) => table.split('\n').slice(2).map((row) => row.split('|').slice(1, -1)));

/** Questions with a table whose bold rows are sums. Each bold figure has to be the total of the rows above it, all of them or those since the last bold row. */
const ADDED = ['is-01', 'is-03', 'is-04', 'is-07', 'bs-01', 'bs-03', 'bs-04', 'cf-01', 'cf-05', 'cf-08', 'cf-10', 'link-01', 'link-03', 'da-04', 'wc-01', 'tax-03', 'tax-04', 'debt-03', 'debt-04', 'debt-05', 'gw-07', 'qoe-01', 'qoe-03', 'qoe-05', 'qoe-06', 'qoe-07'];
it.each(ADDED)('%s: the table adds up', (id) => {
  let checked = 0;
  for (const table of tablesOf(id)) {
    const whole: number[] = [];
    let since: number[] = [];
    for (const [label, ...cells] of table) {
      const total = label.trim().startsWith('**');
      cells.map(amount).forEach((v, i) => {
        if (v === undefined) return;
        if (total) expect([whole[i] ?? 0, since[i] ?? 0].map((x) => roundTo(x, 2)), `${label.trim()}, column ${i + 2}`).toContain(v), checked++;
        else (whole[i] = (whole[i] ?? 0) + v), (since[i] = (since[i] ?? 0) + v);
      });
      if (total) since = [];
    }
  }
  expect(checked).toBeGreaterThan(0);
});

/** Tables whose last column follows from the others in its row, or from the row above. Rows with an empty last cell are left out. */
const across = (row: number[]) => row.reduce((a, b) => a + b, 0);
const ACROSS: Record<string, (row: number[], above: number[]) => number> = {
  'accrual-01': across, 'da-05': across, 'debt-02': across, 'inv-01': across, 'link-04': across, 'sbc-01': across, 'tax-03': across,
  'link-02': ([was, now]) => now - was,
  'cf-07': ([change], above) => (above[1] ?? 0) + change,
  'wc-07': ([spent, collected], above) => (above[2] ?? 0) + collected - spent,
  'wc-09': ([profit, tiedUp]) => profit - tiedUp,
  'da-04': ([even, fast], above) => (above[2] ?? 0) + (fast - even) * T,
  'qoe-04': (row) => across(row) / row.length,
};
it.each(Object.keys(ACROSS))('%s: the last column follows from the others', (id) => {
  let above: number[] = [], checked = 0;
  for (const [label, ...cells] of tablesOf(id)[0]) {
    const row = cells.map(amount);
    if (row.some((v) => v === undefined)) continue;
    const full = row as number[];
    expect(full.at(-1), label.trim()).toBeCloseTo(ACROSS[id](full.slice(0, -1), above), 1);
    above = full, checked++;
  }
  expect(checked).toBeGreaterThan(0);
});

/** Tables whose rows follow from each other in some other way: pairs that have to be equal, in every column that is all figures. r[0] is the first row. */
const DOWN: Record<string, (r: number[]) => [number, number][]> = {
  'accrual-02': (r) => [[r[0] + r[1], r[2]]],
  'cf-03': (r) => [[r[1] + r[2], r[3]]],
  'cf-09': (r) => [[r[0], -r[1] * (1 - T)], [r[0] + r[1], r[2]], [r[2] + r[3], r[4]]],
  'debt-01': (r) => [[-r[0] * (1 - T), r[1]], [r[1], r[2]], [r[2] + r[3], r[4]], [r[5] + r[6], r[4]]],
  'debt-06': (r) => [[r[1] + r[2], r[0]]],
  'debt-07': (r) => [[r[1] + r[2], r[3]], [r[3] + r[4] + r[5], r[6]], [r[7] + r[8], r[6]], [r[0], r[8]], [100 + r[4], r[0] - r[1]]],
  'gw-01': (r) => [[r[0] + r[1] + r[2], r[3]], [r[4] - r[3], r[5]]],
  'gw-02': (r) => [[r[0] - r[1], r[2]], [r[3] + r[4] + r[5], r[6]], [r[2], r[6]]],
  'gw-04': (r) => [[r[0] - r[1], r[2]], [Math.min(r[2], r[3]), r[4]], [r[3] - r[4], r[5]]],
  'gw-05': (r) => [[r[1] < r[0] ? r[0] - r[2] : 0, r[3]], [r[0] - r[3], r[4]]],
  'inv-02': (r) => [[r[0] - r[1], r[2]], [r[2] * T, r[3]], [r[1] + r[4], 10 + 14]],
  'inv-06': (r) => [[r[0] * 10, r[1]], [100 - r[1], r[2]]],
  'is-06': (r) => [[r[0] / r[1], r[2]]],
  'link-06': (r) => [[r[1], r[2]], [r[3] + r[4] + r[5], r[6]], [r[2], r[6]], [r[0], r[5]], [-10 * (1 - T), r[0]]],
  'link-07': (r) => [[r[0] / r[1], r[2]]],
  'qoe-02': (r) => [[r[0] + r[1] + r[2] + r[3], r[4]], [5 + r[4], r[5]]],
  'sbc-02': (r) => [[r[0] + r[1], r[2]], [10 * r[2], r[3]]],
  'sbc-03': (r) => [[r[0] + r[1] + r[2], r[3]], [r[3] + r[4], r[5]], [r[5] + r[6], r[7]]],
  'sbc-05': (r) => [[r[0] * T, r[1]]],
  'tax-01': (r) => [[r[0] + r[1], r[2]], [r[2] * T, r[3]]],
  'tax-02': (r) => [[(100 - r[0]) * T, r[2]], [(100 - r[1]) * T, r[3]]],
  'wc-03': (r) => [[r[1] + r[2], r[0]]],
};
const columnsOf = (id: string) => {
  const rows = tablesOf(id)[0].map((row) => row.slice(1).map(amount));
  return rows[0].map((_, i) => rows.map((row) => row[i])).filter((column): column is number[] => column.every((v) => v !== undefined));
};
it.each(Object.keys(DOWN))('%s: the rows follow from each other', (id) => {
  const columns = columnsOf(id);
  expect(columns.length).toBeGreaterThan(0);
  for (const column of columns) for (const [works, shown] of DOWN[id](column)) expect(shown).toBeCloseTo(roundTo(works, 2), 2);
});
it('balances that build up from one column to the next', () => {
  // accrual-03: paid and not yet delivered. tax-02: tax paid so far less tax charged so far.
  const build = (id: string, into: number, out: number, balance: number) => columnsOf(id).reduce((before, c) => (expect(c[balance], id).toBeCloseTo(before + c[into] - c[out], 6), c[balance]), 0);
  expect([build('accrual-03', 0, 1, 2), build('tax-02', 3, 2, 4)]).toEqual([0, 0]);
  // inv-05: the whole reserve goes on inventory, and only the change in it goes through profit.
  const [reported, fifo] = columnsOf('inv-05');
  expect(fifo.map((v, i) => v - reported[i])).toEqual([48, 40 - 48, 48 - 40]);
});

it('returns, margins and earnings per share in tables', () => {
  const cells = (id: string, row: number) => tablesOf(id)[0][row].slice(1).map((c) => Number.parseFloat(c.replace(/[*$,]/g, '')));
  const divide = (id: string, top: number, bottom: number, shown: number) => cells(id, shown).forEach((v, i) => expect(v, id).toBeCloseTo((100 * cells(id, top)[i]) / cells(id, bottom)[i], 1));
  divide('gw-06', 0, 1, 2), divide('gw-07', 3, 2, 4), divide('accrual-05', 2, 0, 3);
  const [revenue, cost, gross] = [0, 1, 2].map((row) => tablesOf('accrual-05')[0][row].slice(1).map((c) => amount(c)!));
  expect(revenue.map((v, i) => v + cost[i])).toEqual(gross);
  cells('link-05', 3).forEach((eps, i) => expect(eps).toBeCloseTo(100 / cells('link-05', 2)[i], 2)); // $100m of profit over the shares that are left
});

/** Starting figures, in the place where they are said out loud. Results are pinned above, next to the sum they come from. */
const SAID: Record<string, { short?: string[]; follow?: string[] }> = {
  'is-06': { short: ['net income slips from $100m to $95m'] },
  'is-07': { follow: ['It has $50m of EBITDA and $25m of interest', 'why D&A is $35m'] },
  'is-08': { follow: ['With $6m of interest'] },
  'bs-04': { short: ['can have $500m of retained earnings and $20m in the bank'] },
  'bs-06': { follow: ['the market said $200m'] },
  'cf-05': { follow: ['With $30m in the bank', 'and a $20m burn'] },
  'cf-07': { follow: ['receivables up $12m, inventory down $3m and equipment up $10m after depreciation', 'payables up $4m, debt down $10m', 'which is $50m of profit and $5m of stock pay', 'less the $8m dividend'] },
  'cf-08': { short: ['what’s inside the $80m', 'if $20m of it came from paying suppliers later'] },
  'cf-09': { follow: ['had sold for $45m', 'and $45m goes in investing'] },
  'cf-11': { short: ['what the $90m will earn', 'who put in the $40m'], follow: ['Now operations used $30m, investing brought in $50m and financing used $15m', 'company that’s investing $90m', 'If the $90m is mostly', 'it has $60m to pay for it'] },
  'link-03': { short: ['In the first year there’s $10m of depreciation and $10m of interest'], follow: ['it also repays $10m of the loan', 'Cash falls by another $10m, so $15m', 'debt falls by $10m'] },
  'link-04': { follow: ['by the full $100m for now'] },
  'link-05': { short: ['Both take $50m out under financing', 'lower cash and equity by $50m'], follow: ['Debt is up $50m and equity is down $50m'] },
  'link-07': { follow: ['Net debt falls by $100m', 'equity value rises by $100m', 'buy that debt back for $80m', 'gets rid of $100m of debt for $80m', 'the $80m is in financing'] },
  'link-09': { follow: ['a company buys a $30m building', 'free cash flow looks $30m better', 'lent the company $30m for a building'] },
  'link-10': { follow: ['If depreciation had been $20m', 'started the year with $20m of cash'] },
  'da-01': { short: ['buy a $10m machine', 'instead of $10m on day one'] },
  'da-02': { follow: ['Net income falls by $10m, you add back $10m'] },
  'da-03': { follow: ['assets go up by $50m', 'debt goes up by $50m'] },
  'da-06': { follow: ['on the books at $10m', 'Another $10m left PP&E, so $10m more', 'to reach $230m'] },
  'da-07': { follow: ['If $300m has been taken on $400m of equipment'] },
  'wc-02': { short: ['If receivables go up by $12m, it made $12m of sales'], follow: ['Receivables are up $12m, inventory is down $4m and payables are down $3m', 'Receivables use $12m, selling down inventory frees $4m, and paying suppliers uses $3m'] },
  'wc-03': { follow: ['it fell by $20m', 'What if $2m of it', 'and write off $2m', 'it’s a $2m expense today'] },
  'wc-05': { short: ['$365m of sales'] },
  'wc-10': { short: ['can bring in $20m by year end'] },
  'accrual-01': { short: ['do a $10m job in December'] },
  'accrual-05': { short: ['Probably $30', 'Profit is $30 both ways'], follow: ['the site collects $200 today', 'Cash of $200'] },
  'accrual-06': { short: ['a $50m claim', 'show up as a $20m expense'], follow: ['expects to win $50m', 'It has recorded $20m for the case'] },
  'inv-01': { follow: ['The $80m is in receivables'] },
  'inv-03': { follow: ['end up selling for $35m'] },
  'tax-03': { follow: ['last year’s loss had been $100m', 'of this year’s $100m', 'a company with $200m of old losses'] },
  'sbc-01': { follow: ['They get $40m of stock'] },
  'sbc-02': { short: ['I’d take the $30m back off'] },
  'sbc-03': { follow: ['The expense stays at $50m'] },
  'sbc-04': { follow: ['million shares at $25', 'the stock were at $8'] },
  'debt-02': { follow: ['Will next year’s $30m split', 'The whole $30m', 'the company has $45m, that’s 1.5 times'] },
  'debt-05': { follow: ['repay the full $500m'] },
  'debt-06': { follow: ['Say EBIT is $90m', 'income statement shows $10m of interest', 'Add the $20m that went into the plant'] },
  'debt-07': { follow: ['they look $8m better', 'take $8m off the earlier years'] },
  'gw-01': { follow: ['a company with $300m of goodwill and $250m of equity'] },
  'gw-02': { follow: ['operating income falls by $100m'] },
  'gw-05': { follow: ['on the books at $80m less what it costs to sell it', 'later it’s worth $120m', 'The $80m is its new cost'] },
  'gw-06': { follow: ['If they paid $400m for one', 'it makes $20m a year after tax'] },
  'qoe-01': { short: ['that extra $1m is worth'] },
  'qoe-02': { short: ['do the job for $300,000'], follow: ['If the job costs $60,000 a year, I’d take $60,000 off'] },
  'qoe-03': { follow: ['it sold $50m, receivables went up $2m', 'the bank saw only $44m'] },
  'qoe-06': { follow: ['pay for some of the $2m'] },
};
it.each(Object.entries(SAID))('%s: starting figures are in their place', (id, want) => says(all, `acct.${id}`, want));

it('covers every question that has a number in it', () => {
  expect(all.filter((q) => !proved.has(q.id) && PARTS.some((p) => keys(partOf(q, p)).length)).map((q) => q.id)).toEqual([]);
});
