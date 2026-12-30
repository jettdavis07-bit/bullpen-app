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
    prove('acct.is-04', [100, 20, 10, 45, 15, 0, 24, 5], [left(truck), left(soft)], { short: [`That leaves ${$(left(truck))}`] });
    expect(left(soft) / left(truck)).toBeGreaterThan(7);
  });
  it('05: price against volume', () => {
    const sales = 100, moves = 60, fixed = 30, profit = sales - moves - fixed, price = sales * 1.05 - moves - fixed, volume = (sales - moves) * 1.05 - fixed;
    const cup = 4, cost = 2.4, up = cup * 1.05, enough = Math.ceil((100 * (cup - cost)) / (up - cost));
    prove('acct.is-05', ['5%', sales, moves, fixed, ps(cup), ps(cost)], [profit, price, volume, ps(cup - cost), ps(up), ps(100 * (up - cup), 0), ps(5 * (cup - cost), 0), ps(5 * cost, 0), ps(up - cost), enough, 100 - enough], {
      short: [`takes profit to ${$(price)}`, `takes it to ${$(volume)}`],
    });
  });
  it('06: fewer shares', () => {
    const a = 100 / 50, b = 95 / 45, bought = 50 - 45, price = 30;
    prove('acct.is-06', [100, 95, 50, 45, ps(price, 0)], [ps(a), ps(b), cell(1 - 95 / 100), cell(1 - 45 / 50), pct(b / a - 1, 1), bought, bought * price, pct(a / price, 1)], { short: [`from ${ps(a)} to ${ps(b)}`] });
  });
  it('07: under EBITDA', () => {
    const first = 50 - 10 - 8, second = 50 - 35 - 25;
    prove('acct.is-07', [50, 10, 8, 35, 25, pct(T)], [first, second, first * (1 - T)], { short: [`${$(first)} before tax and ${$(first * (1 - T))} after`, `${$(-second)} in the red`], follow: [`so ${$(50 - 25)} is left`] });
    expect(50 / 25).toBe(2);
    expect(50 / 8).toBeGreaterThan(6);
  });
  it('08: fixed costs', () => {
    const sales = 100, moves = 40, fixed = 45, ebit = (s: number) => s - moves * (s / sales) - fixed, a = ebit(100), b = ebit(90), c = ebit(81), strength = (s: number) => (s * (1 - moves / sales)) / ebit(s);
    prove('acct.is-08', [sales, moves, fixed, '10%', '1%', 6, 900, 1000], [a, 90, 36, b, pct(1 - b / a), pct(strength(100) / 100), strength(100), strength(90), pct(1 - c / b), 100 - 90, a - 10, pct(10 / a), b - 6], {
      short: [`EBIT is ${$(b)}`, `${pct(1 - b / a)} lower`],
      follow: [`from ${$(a)} to ${$(a - 10)}, which is ${pct(10 / a)}`, `from ${$(b)} to ${$(b - 6)}, a fall of two thirds`],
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
    prove('acct.bs-02', ['$400,000', '$100,000', 10], [`$${plain(400_000 - 100_000, 0)}`]);
  });
  it('03: the missing $30m', () => {
    const open = 300, close = 310, net = 40, dividends = 10, buyback = 25, stock = 5;
    expect(open + net - dividends - buyback + stock).toBe(close);
    prove('acct.bs-03', [open, close, net, dividends, buyback, stock, '$10', '$40'], [open + net - close, '$30'], { short: [`gets you to ${$(close)}`] });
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
    prove('acct.cf-01', [start, net, dep, unpaid, equipment, loan, dividends], [cfo, cff, change, start + change], { full: [`Cash from operations | ${cfo}`, `Change in cash | ${change}`, `ends the year with ${$(start + change)}`] });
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
    prove('acct.cf-04', [10, 4, 20, 12, 8, 5], [fall, 10 - 8], { short: [`Cash falls by ${$(fall)}`], full: [`shows a ${$(10 - 8)} profit`, `Alder is ${$(8)} out of pocket`] });
    expect(5).toBeLessThan(8);
  });
  it('05: two losses', () => {
    const one = { loss: -20, paper: 25, advance: 15, equipment: -10, shares: 0 }, two = { loss: -20, paper: 5, advance: 0, equipment: -5, shares: 30 }, cfo = (c: typeof one) => c.loss + c.paper + c.advance, change = (c: typeof one) => cfo(c) + c.equipment + c.shares;
    const burn = -(cfo(two) + two.equipment);
    prove('acct.cf-05', [20, 25, 5, 15, 0, 10, 30], [cfo(one), cfo(two), change(one), change(two), burn, (30 / burn) * 12], { full: [`burned ${$(burn)}, ${$(-cfo(two))} in operations and ${$(5)} on equipment`], trap: [`raises ${$(30)} and burns ${$(burn)}`] });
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
      short: [`up by ${$(change)}`, `That is ${$(cfo)}`, `${$(cff)} out`, `leaves ${$(change)}`],
      follow: [`${$(cfo - equipment)}: ${$(cfo)} from operations less ${$(equipment)}`, `so ${$(assets)}`, `equity up ${$(equity)}`, `Also ${$(assets)}`],
      options: [`went up by ${$(change)}`, `went up by ${$(change + 2 * rec)}`, `went up by ${$(change - stock)}`, `went up by ${$(change + cff)}`],
    });
  });
  it('08: two kinds of free cash flow', () => {
    const ebit = 72, interest = 8, da = 35, wc = 3, capex = 50, tax = (ebit - interest) * T, cfo = ebit - interest - tax + da - wc, toAll = ebit * (1 - T) + da - wc - capex;
    prove('acct.cf-08', [80, capex, 20, ebit, interest, da, wc, pct(T), '$80,000', '$50,000'], [cfo, cfo - capex, tax, ebit * T, toAll, toAll - (cfo - capex), `$${plain(80_000 - 50_000, 0)}`], { short: [`free cash flow is ${$(cfo - capex)}`], full: [`The ${$(interest * (1 - T))} between them`] });
    expect(toAll - (cfo - capex)).toBeCloseTo(interest * (1 - T), 10);
  });
  it('09: selling a warehouse', () => {
    const gain = run('sale-at-gain', { book: 60, gain: 40 }), loss = run('sale-at-loss', { book: 60, loss: 15 });
    prove('acct.cf-09', [100, 60, 45, pct(T)], [100 - 60, gain('is.netIncome'), gain('cf.cfo'), gain('cf.cfi'), gain('cf.change'), 60 - 45, loss('is.netIncome'), loss('cf.change'), 15 * T], {
      short: [`net income is up ${$(gain('is.netIncome'))}`, `Cash is up ${$(gain('cf.change'))}`, `PP&E is down ${$(-gain('bs.ppe'))}`, `both sides are up ${$(gain('bs.assets'))}`],
      full: [`is ${$(gain('cf.cfo'))}, and that is the tax`],
      follow: [`Net income falls by ${$(-loss('is.netIncome'))}`, `Cash is up ${$(loss('cf.change'))}`, `saves ${$(15 * T)} of tax`],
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
    prove('acct.cf-11', [60, 90, 40, 30, 50, 15], [60 - 90 + 40, -30 + 50 - 15], { short: [`with ${$(60 - 90 + 40)} more cash`], follow: [`went up by ${$(-30 + 50 - 15)}`] });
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
      short: [`PP&E and debt are both up ${$(day('bs.debt'))}`, `pre-tax income is down ${$(-year('is.preTax'))} and net income is down ${$(-year('is.netIncome'))}`, `cash is down ${$(-year('cf.change'))}`, `assets are down ${$(-year('bs.assets'))}`],
      follow: [`so ${$(10 - year('cf.change'))} in total`, `Net income is down ${$(-own('is.netIncome'))}`, `cash is up ${$(own('cf.change'))}`],
    });
    expect(day('cf.change')).toBe(0);
  });
  it('04: the factory fails', () => {
    const off = run('factory-with-debt', {}, 2), two = total('factory-with-debt', {}, 2);
    prove('acct.link-04', [100, 10, 0, pct(T)], [90, off('is.netIncome'), off('cf.cfo'), off('cf.change'), off('bs.assets'), 15, 5, two('is.netIncome')], {
      short: [`a ${$(90)} write-off, and net income falls by ${$(-off('is.netIncome'))}`, `operations are up ${$(off('cf.cfo'))}`, `cash is down ${$(-off('cf.change'))}`, `assets fall by ${$(-off('bs.assets'))}`],
      full: [`net income is down ${$(-two('is.netIncome'))} and cash is down ${$(-two('cf.change'))}`],
      follow: [`the ${$(90 * T)} of tax savings`],
    });
    expect(off('cf.change') - 90 * T).toBe(-100);
  });
  it('05: a dividend and a buyback', () => {
    const shares = 50, price = 40, paid = 50, net = 100, bought = paid / price, left = shares - bought, value = shares * price;
    prove('acct.link-05', [paid, shares, ps(price, 0), net], [value, ps(paid / shares), bought, left, ps(net / shares), ps(net / left), ps((value - paid) / shares, 0), ps(paid / shares, 0)], { full: [`Share price afterwards | ${ps((value - paid) / shares, 0)} | ${ps((value - paid) / left, 0)}`] });
    expect(run('dividend-paid', { amount: 50 })('bs.equity')).toBe(run('buyback', { amount: 50 })('bs.equity'));
  });
  it('06: cash, later, or shares', () => {
    const now = run('cash-cost', { amount: 10 }), later = run('accrued-wages', { amount: 10 }), paid = total('accrued-wages', { amount: 10 }), stock = run('stock-pay', { amount: 10 });
    for (const w of [now, later, stock]) expect(w('is.netIncome')).toBe(-7.5);
    expect(later('cf.change')).toBe(stock('cf.change'));
    expect(paid('cf.change')).toBe(now('cf.change'));
    prove('acct.link-06', [10, 0, pct(T)], [now('is.netIncome'), later('cf.change')], { short: [`net income falls by ${$(-now('is.netIncome'))}`, `cash falls by ${$(-now('cf.change'))}`, `cash goes up by ${$(later('cf.change'))}`] });
  });
  it('07: shares for debt', () => {
    const debt = 100, rate = 0.08, price = 20, net = 60, shares = 40, saved = debt * rate * (1 - T), more = debt / price, cheap = run('buy-debt-at-discount', { amount: 100, discount: 0.2 });
    prove('acct.link-07', [debt, pct(rate), ps(price, 0), net, shares, 80], [debt * rate, saved, ps(net / shares), net + saved, shares + more, ps((net + saved) / (shares + more)), pct(net / shares / price, 1), pct(rate * (1 - T)), 20, cheap('is.netIncome')], {
      short: [`${$(debt * rate)} to pre-tax income and ${$(saved)} to net income`],
      follow: [`books a ${$(100 - 80)} gain, so net income is up ${$(cheap('is.netIncome'))}`],
    });
  });
  it('08: four things at once', () => {
    const cost = 40, price = 60, owed = price / 2, pre = price - cost, net = pre * (1 - T), cash = net - owed + cost;
    expect(cash).toBe(owed - pre * T); // what customers paid, less the tax
    expect(cash + owed).toBe(cost + net);
    prove('acct.link-08', [cost, price, pct(T)], [owed, pre, net, cash, cash + owed, pre * T, cost - owed], { short: [`Cash is up ${$(cash)}`, `which is ${$(cash + owed)}`, `which is also ${$(cost + net)}`], full: [`so cash is about to fall by ${$(cost - owed)}`, `it will be up ${$(net)} in total`] });
  });
  it('09: a seller loan', () => {
    prove('acct.link-09', [30], []);
  });
  it('10: working backwards', () => {
    const net = 40, dep = 15, ppe = 25, debt = -30, capex = ppe + dep, cash = net + dep - capex + debt;
    expect(cash).toBe(debt + net - ppe);
    prove('acct.link-10', [net, dep, ppe, debt, 20], [capex, net + dep, cash, debt + net, 20 + cash], { short: [`Cash fell by ${$(-cash)}`, `spent ${$(capex)} on equipment`, `brought in ${$(net + dep)}`], full: [`${ppe} + ${dep} = ${capex}`, `${net} + ${dep} - ${capex} - ${-debt} = ${cash}`], follow: [`It has ${$(20 + cash)} left`] });
    expect([net + dep - ppe + debt, net + dep - capex, net - capex + debt]).toEqual([0, 15, -30]); // the three wrong options
  });
});

describe('depreciation and capital spending', () => {
  it('01: a ten-year machine', () => {
    prove('acct.da-01', [10], [10 / 10], { short: [`you record ${$(10 / 10)} of expense each year`] });
  });
  it('02: depreciation up $10m', () => {
    const up = run('depreciation-up', { amount: 10 });
    prove('acct.da-02', [10, pct(T)], [up('is.netIncome'), up('cf.change')], {
      short: [`net income falls by ${$(-up('is.netIncome'))}`, `cash from operations is up ${$(up('cf.cfo'))}`, `assets are down ${$(-up('bs.assets'))}`, `retained earnings are down ${$(-up('bs.retained'))}`],
    });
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
    prove('acct.da-04', [cost, 1, 2, 3, 4, 5, pct(T), pct(2 / life)], [line, ...fast, ...saved], { short: [`straight-line is ${$(line)} a year`, `takes ${$(fast[0])} in the first year`], full: [`the company has ${$(Math.max(...saved))} more in the bank`] });
  });
  it('05: capitalized or expensed', () => {
    const e = run('capitalize-instead', { amount: 30, life: 3 });
    prove('acct.da-05', [30, 0, 1, 2, 3, pct(T)], [30 / 3, e('is.ebitda'), e('is.preTax'), e('is.netIncome'), e('cf.change')], {
      short: [`EBITDA is ${$(e('is.ebitda'))} higher, pre-tax income is ${$(e('is.preTax'))} higher, and net income is ${$(e('is.netIncome'))} higher`, `the other ${$(e('bs.assets') - e('bs.cash'))}`],
      trap: [`pays ${$(-e('cf.change'))} more tax`],
    });
  });
  it('06: spending from two balances', () => {
    const from = 200, to = 230, dep = 25, spent = to - from + dep, sold = 10;
    prove('acct.da-06', [from, to, dep, sold], [from - dep, to - from, spent, spent + sold, to - from - dep], { short: [$(spent), `down to ${$(from - dep)}`, `${$(to - from)} plus ${$(dep)}`], follow: [`it spent ${$(spent + sold)}`], options: [$(spent), $(to - from), $(to - from - dep), $(dep)] });
  });
  it('07: running down the equipment', () => {
    const ppe = 200, dep = 40, spend = dep / 2, gap = dep - spend;
    prove('acct.da-07', [ppe, dep, 10, 300, 400], [spend, ppe - 5 * gap, gap * 10], { full: [`after five years it is ${$(ppe - 5 * gap)}`, `is paying ${$(gap * 10)} for a number`] });
    expect(300 / 400).toBe(0.75); // "about three quarters"
  });
  it('08: hidden depreciation', () => {
    const sales = 600, cogs = 400, inside = 25;
    prove('acct.da-08', [90, 30, sales, cogs, inside], [90 + 30, pct((sales - cogs) / sales), pct((sales - cogs + inside) / sales)], { short: [`EBITDA is ${$(90 + 30)}`] });
  });
});

describe('working capital', () => {
  it('01: what is tied up', () => {
    prove('acct.wc-01', [40, 30, 25], [40 + 30 - 25], { short: [`${$(40 + 30 - 25)} is tied up`] });
  });
  it('02: up and down', () => {
    prove('acct.wc-02', [12, 4, 3, '$20'], [-12 + 4 - 3], { follow: [`falls by ${$(12 - 4 + 3)}`] });
  });
  it('03: collecting', () => {
    const paid = run('credit-sale', { amount: 20 }, 1);
    prove('acct.wc-03', [20, 0, 2], [paid('cf.cfo'), 20 - 2], { short: [`goes up by ${$(paid('cf.cfo'))}`], follow: [`you collect ${$(20 - 2)}`] });
    expect([paid('is.netIncome'), paid('bs.assets')]).toEqual([0, 0]);
  });
  it('04: a supermarket', () => {
    const day = 365 / 365, cost = 0.8, stock = 10 * cost, owed = 40 * cost, wc = stock - owed;
    prove('acct.wc-04', [365, cost, 10, 40], [day, stock, owed, wc, wc / 2], { full: [`That is ${$(wc)}`, `another ${$(-wc)} comes in`, `${$(-wc / 2)} has to go back out`] });
  });
  it('05: fifteen more days', () => {
    const later = run('customers-pay-later', { revenue: 365, days: 15 });
    prove('acct.wc-05', [365, 40, 55, '8%'], [365 / 365, 55 - 40, 0.08 * 15], { short: [`about ${$(-later('cf.change'))}`], follow: [`${$(0.08 * 15)} of interest`], options: [`about ${$(15)} lower`, `about ${$(55)} lower`, `about ${$(1)} lower`] });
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
      short: [`net income falls by ${$(-lost('is.netIncome'))}`, `cash is up ${$(lost('cf.change'))}`, `equity is down ${$(-lost('bs.equity'))}`],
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
      short: [`another ${$(double.needs)} for inventory and receivables, and it earns ${$(double.profit)}`, `${$(double.needs - double.profit)} short`, `about ${pct(limit)} a year`],
      follow: [`need ${$(0.1 * 2 * sales)} in total`, `has ${$(sales * wc)} already, so ${$(0.1 * 2 * sales - sales * wc)} more`],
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
    const sold = run('subscription', { amount: 12, months: 1 });
    prove('acct.accrual-02', [12, 1, 2, '$600'], [ps(600 / 12, 0), ps(600 / 2, 0)], { short: [`so ${$(sold('is.revenue'))} moves out of deferred revenue`] });
    expect(sold('bs.deferredRevenue')).toBe(12 - 1);
  });
  it('03: a contract signed in October', () => {
    const year = 30 / 3, first = (year * 3) / 12, revenue = [first, year, year, 30 - first - 2 * year], cash = [year, year, year, 0];
    let deferred = 0;
    const left = cash.map((c, i) => (deferred += c - revenue[i]));
    expect(revenue.reduce((a, b) => a + b)).toBe(30);
    expect(left).toEqual([7.5, 7.5, 7.5, 0]);
    prove('acct.accrual-03', [30, 1, 2, 3, 4, 31, 0], [year, ...revenue, ...left, 30 - year, 30 - first], {
      short: [`${$(first)} of revenue`, `the other ${$(year - first)} is deferred revenue`, `The remaining ${$(30 - year)}`],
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
    prove('acct.accrual-05', [ps(room, 0), ps(fee, 0), sold, 2, 0, '100%'], [ps(room - fee, 0), pct(keep), agent('is.revenue'), sold * (1 - keep), 2 * agent('is.revenue'), 2 * sold], { full: [`One is worth ${$(2 * agent('is.revenue'))} and the other $2bn`] });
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
      short: [`Cash is down ${$(-buys('cf.change'))}`, `net income is ${$(sells('is.netIncome'))}`, `cash is up ${$(sells('cf.change'))}`, `equity is up ${$(sells('bs.equity'))}`],
      follow: [`cash falls by ${$(-(sells('is.netIncome') + cost - price))}`, `Revenue is ${$(price / 2)} and cost of goods sold is ${$(cost / 2)}`],
    });
  });
  it('02: two lamps', () => {
    const gap = run('lifo-instead', { gap: 20 }), fifo = 20 - 10, lifo = 20 - 14;
    prove('acct.inv-02', ['$10', '$14', '$20', pct(T)], [gap('is.preTax'), gap('cf.change'), ps(fifo, 0), ps(lifo, 0), ps(fifo * T), ps(lifo * T), ps((fifo - lifo) * T, 0)], { short: [`pre-tax income is ${$(-gap('is.preTax'))} lower and it saves ${$(gap('cf.change'))} of tax`] });
  });
  it('03: last year’s coats', () => {
    const down = run('inventory-write-down', { cost: 50, loss: 20, extra: 5 }), sold = run('inventory-write-down', { cost: 50, loss: 20, extra: 5 }, 1);
    prove('acct.inv-03', [50, 30, 35, pct(T), '$500', '$300'], [50 - 30, down('is.netIncome'), down('cf.change'), 35 - 30, sold('is.netIncome'), sold('cf.change'), '$200'], {
      short: [`falls by ${$(50 - 30)} and net income by ${$(-down('is.netIncome'))}`, `cash is up ${$(down('cf.change'))}`, `equity is down ${$(-down('bs.equity'))}`],
      follow: [`${$(sold('is.netIncome'))} after, and ${$(sold('cf.change'))} of cash`],
    });
  });
  it('04: days on the shelf', () => {
    const days = 60, was = days * 1, now = was * 1.3, sells = 1.05;
    prove('acct.inv-04', ['30%', '5%', days, 1], [now, sells, Math.round(now / sells), now - was], { full: [`That is ${Math.round(now / sells)} days`, `${$(now - was)} of cash`] });
    expect(now / sells - days).toBeCloseTo(14, 0); // "two more weeks"
  });
  it('05: the LIFO reserve', () => {
    const was = 40, now = 48, change = now - was, stock = 200, cogs = 500, ebitda = 60;
    prove('acct.inv-05', [was, now, stock, cogs, ebitda, 8, pct(T)], [change, change * T, change * (1 - T), now * (1 - T), stock + now, cogs - change, ebitda + change, 8 * change], { short: [`${$(change)} lower on FIFO`, `${$(change * T)} more tax and ${$(change * (1 - T))} more net income`], full: [`equity would be ${$(now * (1 - T))} higher`, `is ${$(8 * change)} of value`] });
  });
  it('06: making more than it sells', () => {
    const fixed = 100, sold = 10, made = 12.5, each = fixed / made, parked = (made - sold) * each, next = 7.5;
    expect(next + made - sold).toBe(sold);
    prove('acct.inv-06', [fixed, sold, made, next, 0], [ps(fixed / sold, 0), ps(each, 0), sold * each, parked, fixed + parked], { short: [`Then ${$(sold * each)} is an expense and ${$(parked)} sits in inventory`], follow: [`it expenses ${$(fixed + parked)}`] });
  });
});

describe('deferred taxes and losses', () => {
  it('01: a machine written off faster for tax', () => {
    const before = 100, books = 100 / 5, ret = 40, year = run('faster-tax-depreciation', { cost: 100, life: 5, share: 0.4 });
    prove('acct.tax-01', [before, ret, pct(T)], [books, before - books, before - ret, (before - ret) * T, year('bs.dtl')], { short: [`Taxable profit is ${$(ret - books)} lower`, `pays ${$(year('bs.dtl'))} less`], full: [`Tax at 25% | ${(before - books) * T} | ${(before - ret) * T}`] });
    expect((before - books) * T - (before - ret) * T).toBe(year('bs.dtl'));
  });
  it('02: a warranty', () => {
    const now = run('warranty', { amount: 20 }), profit = 100, cost = 20;
    prove('acct.tax-02', [profit, cost, 0, pct(T)], [now('bs.dta'), profit * T, (profit - cost) * T], { short: [`it has a ${$(now('bs.dta'))} deferred tax asset`] });
    expect(profit * T - (profit - cost) * T).toBe(now('bs.dta'));
  });
  it('03: a loss, then a profit', () => {
    const lost = run('net-operating-loss', { loss: 40, profit: 100 }), made = run('net-operating-loss', { loss: 40, profit: 100 }, 1), pays = (loss: number, profit: number) => (profit - Math.min(loss, 0.8 * profit)) * T;
    expect(made('is.taxCurrent')).toBe(pays(40, 100)); // an expense counts as plus on its own line
    prove('acct.tax-03', [40, 100, 0, 200, '80%', pct(T)], [100 - 40, pays(40, 100), 100 * T, lost('bs.dta'), lost('is.netIncome'), made('is.netIncome'), lost('is.netIncome') + made('is.netIncome'), 0.8 * 100, pays(100, 100), 100 - 80], {
      short: [`${$(pays(40, 100))}. It can carry`, `only ${$(60)} is taxed`, `still show ${$(100 * T)} of tax`],
      follow: [`so it pays ${$(pays(100, 100))}`],
      options: [$(pays(40, 100)), $(100 * T), $(40 * T), $(pays(80, 100))],
    });
  });
  it('04: three tax rates', () => {
    const pre = 100, expense = pre * T - 4 - 5 + 2, later = 6;
    prove('acct.tax-04', [pre, 4, 5, 2, later, pct(T)], [pre * T, expense, pct(expense / pre), expense - later, pct((expense - later) / pre)], { full: [`made of ${$(expense - later)} paid now and ${$(later)} deferred`] });
  });
  it('05: giving up on old losses', () => {
    const given = run('valuation-allowance', { amount: 50 });
    prove('acct.tax-05', [50, 30, pct(T)], [50 / T], { short: [`net income falls by the full ${$(-given('is.netIncome'))}`] });
    expect(given('cf.change')).toBe(0);
  });
  it('06: is it debt?', () => {
    const today = [1, 2, 3].reduce((sum, year) => sum + 10 / 1.08 ** year, 0);
    prove('acct.tax-06', [30, 5, 10, 1.08, 2, 3, pct(0.08)], [roundTo(today, 1)], { full: [`worth about ${$(roundTo(today, 1))} today`] });
  });
});

it('covers every question that has a number in it', () => {
  expect(all.filter((q) => !proved.has(q.id) && PARTS.some((p) => keys(partOf(q, p)).length)).map((q) => q.id)).toEqual([]);
});
