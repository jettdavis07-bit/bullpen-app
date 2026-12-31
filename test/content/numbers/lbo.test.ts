/**
 * Works out every figure in the buyout answers and checks that the words say it.
 * `proves` also lists any figure in a question that is neither worked out nor given, so a slip anywhere in the text shows up.
 */
import { expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { say } from '~/core/fmt';
import { range, sum } from '~/core/num';
import { questions as basics } from '~/content/questions/lbo/basics';
import { questions as debt } from '~/content/questions/lbo/debt';
import { questions as exit } from '~/content/questions/lbo/exit';
import { questions as paper } from '~/content/questions/lbo/paper';
import { questions as returns } from '~/content/questions/lbo/returns';
import { questions as su } from '~/content/questions/lbo/su';
import { questions as value } from '~/content/questions/lbo/value';
import { loan, runLbo, valueBridge, type LboInput } from '~/finance/lbo';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...basics, ...su, ...returns, ...paper, ...debt, ...value, ...exit];
const PARTS = ['ask', 'short', 'full', 'points', 'trap', 'follow', 'options'] as const;
type Want = Partial<Record<(typeof PARTS)[number], (string | number)[]>>;

/** Every figure in a text: "$7.5m", "10%", "7.4". Whole numbers up to 12 with no unit are years, steps and counts, and are left alone. */
const figures = (s: string): string[] => (s.match(/(?<![\w.])\$?\d[\d,]*(?:\.\d+)?(?:%|x\b|m\b|bn\b)?/g) ?? []).map((f) => f.replace(/,$/, '')).filter((f) => !(/^\d+$/.test(f) && +f <= 12));
const proved = new Set<string>();

/** The text says what the sum gives, and holds no figure that is missing from `want` and `given`. */
function proves(id: string, want: Want, given: (string | number)[] = []): void {
  says(all, id, want);
  proved.add(id);
  const q = all.find((x) => x.id === id)!, known = new Set([...Object.values(want).flat(), ...given].flatMap((v) => figures(String(v))));
  const stray = PARTS.flatMap((p) => figures(partOf(q, p)).filter((f) => !known.has(f)).map((f) => `${p}: ${f}`));
  expect([...new Set(stray)], `${id} has figures nobody worked out`).toEqual([]);
}

const $ = (v: number, d?: number): string => say(v, 'usdm', d);
const pct = (v: number, d?: number): string => say(v, 'pct', d);
const x = (v: number, d = 1): string => `${v.toFixed(d)}x`;
const fixed = (v: number, d = 1): string => `${(v * 100).toFixed(d)}%`;
const T = 0.25;
const fullOf = (id: string): string => partOf(all.find((q) => q.id === id)!, 'full');
/** One line of a table, cell by cell. */
const row = (...cells: string[]): RegExp => new RegExp(cells.map((c) => c.replace(/[$.()%+]/g, '\\$&')).join('[ \\t|]+'));

/** The yearly return that turns `put` into `back` over `years`. */
const irr = (put: number, back: number, years = 5): number => (back / put) ** (1 / years) - 1;
/** The rate at which dated cash flows are worth nothing today, by halving the gap. */
const irrOf = (flows: number[]): number => {
  let lo = -0.9, hi = 5;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (sum(flows.map((f, t) => f / (1 + mid) ** t)) > 0) lo = mid; else hi = mid; }
  return lo;
};
/** Debt after `years`, when `cash` before interest pays interest at `rate` after tax and the rest pays debt. */
const paydown = (debt: number, cash: number, rate: number, years = 5): number => range(years).reduce((d) => d * (1 + rate) - cash, debt);

/** The running example. */
const DEAL = { ebitda: 50, multiple: 10, price: 500, debt: 300, equity: 200, exitEbitda: 70, exitDebt: 200, exitValue: 700, out: 500 };

// ---------------------------------------------------------------- the deal itself

it('holds the running example together', () => {
  expect(DEAL.ebitda * DEAL.multiple).toBe(DEAL.price);
  expect(DEAL.debt + DEAL.equity).toBe(DEAL.price);
  expect(DEAL.exitEbitda * DEAL.multiple).toBe(DEAL.exitValue);
  expect(DEAL.exitValue - DEAL.exitDebt).toBe(DEAL.out);
});

it('lbo.basics-01: start to finish', () => {
  const { equity, out, exitValue, exitDebt } = DEAL, nine = 9 * 70 - exitDebt;
  expect(1.2 ** 5).toBeCloseTo(2.5, 1);
  proves('lbo.basics-01', {
    short: [$(50 * 10), $(exitValue), $(out), '2.5 times its money', `about a ${pct(irr(equity, out), 0)} IRR`], full: [$(500), $(exitValue), $(out), out / equity, pct(irr(equity, out), 0)], points: [`${out / equity}x`, pct(irr(equity, out), 0)], trap: [$(exitValue), exitValue / equity, $(out)],
    follow: [`puts in ${$(equity)} and gets back ${$(out)}`, `${$(20 * 10)} from growth`, `${$(300 - 200)} from debt`, $(20), $(9 * 70), `is ${$(nine)}`, nine / equity, `about ${pct(irr(equity, nine))}`, `${out / equity} times and about ${pct(irr(equity, out), 0)}`],
  }, ['$50m', '$300m', '$200m', '$100m', '$70m', '500', '200']);
});

it('lbo.basics-02: the rental house', () => {
  const kept = 500_000 - 300_000, fall = 500_000 * 0.8, usd = (v: number): string => `$${v.toLocaleString('en-US')}`;
  expect(kept / 100_000).toBe(2);
  expect(500_000 - 100_000 - fall).toBe(0);
  proves('lbo.basics-02', { short: [usd(500_000 - 100_000), usd(kept), 'twice what you put in'], full: [usd(fall), usd(fall - 300_000)] }, ['$500,000', '$100,000', '$300,000', '20%']);
});

it('lbo.basics-03: good years and bad', () => {
  const interest = 300 * 0.08, levered = (r: number): number => (500 * r - interest) / 200, cell = (v: number): string => (v < -1e-9 ? `(${pct(-v, 0)})` : pct(Math.abs(v), 0));
  for (const r of [0.2, 0.1, 0.08, 0, -0.1]) expect(fullOf('lbo.basics-03')).toMatch(row(cell(r), cell(r), cell(levered(r))));
  expect(levered(0.08)).toBeCloseTo(0.08, 9);
  proves('lbo.basics-03', { short: [$(500 * 0.1), $(interest), $(50 - interest), `That’s ${pct(levered(0.1), 0)}`, `I lose ${pct(-levered(0), 0)}`], full: [$(interest), pct(levered(0.2), 0), pct(levered(0.1), 0), pct(-levered(0), 0), pct(-levered(-0.1), 0)], follow: [$(500 * 0.08), $(interest), $(interest * T), pct((interest * T) / 200, 0)] }, ['$500m', '10%', '$300m', '8%', '$200m', '20%', '0%', '25%']);
});

it('lbo.basics-04: cash after capital spending', () => {
  proves('lbo.basics-04', { short: ['Steady cash flow, little capital spending'] }, ['$20m', '$30m']);
});

it('lbo.basics-05: the bad year decides', () => {
  const rows = [['Dental offices', 46], ['Homebuilder', 15]] as const, cell = (v: number): string => (v < 0 ? `(${$(-v)})` : $(v));
  for (const [name, bad] of rows) expect(fullOf('lbo.basics-05')).toMatch(row(name, '$50m', $(bad), cell(bad - 24)));
  proves('lbo.basics-05', { full: [$(46 - 24), $(24 - 15)] }, ['$24m', '$50m', '$46m', '$15m']);
});

it('lbo.basics-06: how a fund can beat a competitor', () => {
  const pays = (r: number): number => 300 + 500 / (1 + r) ** 5;
  expect(pays(0.2)).toBeGreaterThan(495);
  expect(pays(0.2)).toBeLessThan(505);
  proves('lbo.basics-06', { short: [`about ${$(pays(0.17), 0)}`], full: [`up to ${$(20 * 10)}`, `about ${$(pays(0.17), 0)}`] }, ['$20m', '20%', '$500m', '17%', '$300m', '$530m']);
});

it('lbo.basics-07: the same company for a DCF and for a fund', () => {
  const pv = (v: number, r: number, n: number): number => v / (1 + r) ** n, early = sum(range(5).map((i) => pv(35, 0.1, i + 1))), sale = pv(700, 0.1, 5), dcf = early + sale;
  const left = paydown(300, 35, 0.08 * (1 - T)), gets = 700 - left, puts = gets / 1.2 ** 5, fund = puts + 300;
  expect(Math.round(fund / 10) * 10).toBe(500);
  proves('lbo.basics-07', { short: [`about ${$(dcf, 0)}`, 'about $500m'], full: [$(early, 0), $(sale, 0), $(dcf, 0), `about ${$(left, 0)}`, `about ${$(gets, 0)}`, $(puts, 0), $(fund, 0), pct(0.6 * 0.06 + 0.4 * 0.2)], points: [$(dcf, 0), '$500m'] }, ['10%', '20%', '$35m', '$700m', '$300m', '8%', '6%', '60%', '40%', '$450m']);
});

it('lbo.basics-08: a 20% fall', () => {
  const at = (e: number) => ({ debt: x(300 / e), cover: x(e / 24), value: $(e * 10), fund: $(e * 10 - 300) }), [was, now, worse] = [50, 40, 30].map(at);
  for (const [name, k] of [['Debt to EBITDA', 'debt'], ['EBITDA to interest of $24m', 'cover'], ['Value at 10x', 'value'], ['Left for the fund', 'fund']] as const) expect(fullOf('lbo.basics-08')).toMatch(row(name, was[k], now[k], worse[k]));
  expect(300 / 40).toBe(7.5);
  expect(50 / 24).toBeCloseTo(2, 0);
  proves('lbo.basics-08', { short: [$(50 * 0.8), 'seven and a half', (40 / 24).toFixed(1), now.value, now.fund, 'half of its money'], full: [was, now, worse].flatMap((v) => [v.debt, v.cover, v.value, v.fund]), trap: [`${$(500 - 400)} drop`], follow: [$(300 / 10), $(30 * 10), pct(1 - 30 / 50, 0)], options: [`With ${pct(300 / 500, 0)} debt it falls by half`] }, ['20%', '$500m', '$50m', '$300m', '$24m', '$200m', '10x', '$30m']);
});

it('lbo.basics-09: who loses what', () => {
  proves('lbo.basics-09', { short: [`lose ${$(300 - 250)}`, `missing ${$(300 - 250)}`], full: ['$0m'] }, ['$200m', '$300m', '$250m']);
});

it('lbo.basics-10: fees and carry', () => {
  proves('lbo.basics-10', { short: [$(500 * 0.02), $(500 * 2 - 500), $(500 * 0.2)], trap: [$(500 * 0.8)] }, ['2%', '20%', '8%', '$500m', '6%']);
});

// ---------------------------------------------------------------- closing day

it('lbo.su-01: both sides of the table', () => {
  const uses = 500 + 15 + 10, debt = 200 + 100, equity = 25 + 200;
  expect(debt + equity).toBe(uses);
  expect(debt / 50).toBe(6);
  proves('lbo.su-01', { short: [$(uses), $(debt), $(uses - debt - 25)], full: [$(uses), $(debt), $(equity), pct(equity / uses, 0)], follow: [pct(equity / uses, 0), `lose ${pct(1 - debt / 500, 0)} of its value`] }, ['$500m', '$15m', '$10m', '$25m', '$200m', '$100m', '$50m', /* The average share of equity in US buyouts: PitchBook LCD, as quoted by Axios on October 24, 2023. */ '41%', '2021', '2023']);
});

it('lbo.su-02: the size of the check', () => {
  const price = 9 * 80, uses = price + 20 + 10, at = (m: number) => ({ debt: m * 80, check: uses - m * 80 }), [five, four] = [5, 4].map(at);
  expect(fullOf('lbo.su-02')).toMatch(row('Debt', String(five.debt), String(four.debt)));
  expect(fullOf('lbo.su-02')).toMatch(row('Your check', String(five.check), String(four.check)));
  expect(fullOf('lbo.su-02')).toMatch(row('Your share', pct(five.check / uses, 0), pct(four.check / uses, 0)));
  expect(four.check / five.check - 1).toBeLessThan(0.25);
  expect(four.check / five.check - 1).toBeGreaterThan(0.2);
  proves('lbo.su-02', {
    short: [$(five.check), $(price), $(uses), $(five.debt), `about ${pct(five.check / uses, 0)}`, $(five.debt - four.debt), $(four.check)], full: [price, uses, five.debt, four.debt, five.check, four.check, pct(four.check / uses, 0), $((9 - 5) * 80)], points: [$(price), $(uses), $(five.debt), $(five.check)], trap: [$(price - five.debt), $(20 + 10)],
    follow: [$(uses), $(five.check - 30), $(five.check), pct(30 / five.check)], options: [$(five.check), $(price - five.debt), $(price + 20 - five.debt), $(four.check), $(uses)],
  }, ['$80m', '$20m', '$10m', '80', '20', '5x', '4x']);
});

it('lbo.su-03: what the seller keeps', () => {
  const take = 600 - 150 + 30;
  proves('lbo.su-03', { short: [$(take)], full: [take], points: [$(take)], options: [$(take), $(600 - 150), $(600 - 150 - 30)] }, ['$600m', '$150m', '$30m', '600', '150', '30', '$600,000', '$150,000']);
});

it('lbo.su-04: the balance sheet the day after', () => {
  const uses = 500 + 15, equityIn = uses - 300, goodwill = 500 - (230 - 30), assets = 230 + goodwill, debt = 300 - 9, equity = equityIn - 6;
  expect(30 + debt + equity).toBe(assets);
  expect(30 + 80 + 120).toBe(230);
  expect(500 - 80).toBeGreaterThan(120);
  for (const cells of [['Goodwill', 0, goodwill], ['Total assets', 230, assets], ['Debt', 80, debt], ['Equity', 120, equity], ['Total', 230, assets]] as const) expect(fullOf('lbo.su-04')).toMatch(row(...cells.map(String)));
  expect(goodwill / assets).toBeGreaterThan(0.5);
  proves('lbo.su-04', { short: [$(goodwill)], full: [$(equityIn), goodwill, assets, debt, equity, equityIn], follow: [`${$(goodwill)} of it is ${$(goodwill / 15)} a year`, `saves ${$((goodwill / 15) * T)} of tax`] }, ['15', '25%', '$200m', '$500m', '$15m', '$300m', '230', '30', '80', '120', '500', '300', '$9m', '$6m']);
});

/** Cash before interest each year in the running example: the amount that takes $300m of debt at 8% (6% after tax) down to $200m in five years. */
const CASH = (300 * 1.06 ** 5 - 200) / sum(range(5).map((i) => 1.06 ** i));

it('lbo.su-05: lenders come back short', () => {
  expect(paydown(300, CASH, 0.06)).toBeCloseTo(200, 6);
  const more = 700 - paydown(250, CASH, 0.06), note = 50 * 1.1 ** 5, plan = 500;
  // The interest on the seller's note is added to it, and it lowers the tax bill each year all the same. The tax saved pays down the bank.
  const bank = range(5).reduce((owed, i) => owed * 1.06 - CASH - 50 * 1.1 ** i * 0.1 * T, 250), seller = 700 - bank - note;
  const line = (name: string, put: number, back: number): void => expect(fullOf('lbo.su-05')).toMatch(row(name, $(put), $(back, 0), x(back / put), pct(irr(put, back), 0)));
  line('The plan, $300m of debt', 200, plan); line('A bigger check', 250, more); line('A seller note at 10%', 200, seller);
  proves('lbo.su-05', { short: [`about ${pct(irr(200, plan), 0)} a year`, `about ${pct(irr(250, more), 0)}`, `close to ${pct(irr(200, seller), 0)}`], full: [$(more, 0), $(seller, 0), x(more / 250), x(seller / 200), $(more - plan, 0), `about ${pct(irr(50, more - plan), 0)} a year`, $(note, 0), `costs ${pct(0.1 * (1 - T), 1)} a year`] }, ['$500m', '$300m', '$250m', '$50m', '$700m', '$200m', '2.5x', '20%', '10%', '6%', '$60m']);
});

it('lbo.su-06: the founder keeps some in', () => {
  const stake = 500 * 0.1, home = stake - 20, share = 20 / 200;
  expect(home / stake).toBeGreaterThan(0.5);
  proves('lbo.su-06', { short: [pct(share, 0), $(stake), $(home), $(200 - 20), $(20 * 2.5)], full: [$(stake), $(home), pct(share, 0)], points: [$(stake), pct(share, 0)], trap: [pct(20 / 500, 0)], options: [pct(share, 0), pct(20 / 500, 0), pct(home / 500, 0), pct(20 / stake, 0)] }, ['$500m', '$300m', '$200m', '$20m', '$0m', '90%']);
});

// ---------------------------------------------------------------- returns

it('lbo.returns-01: how much and how fast', () => {
  for (const [n, d] of [[3, 0], [5, 0], [7, 0], [10, 1]] as const) expect(fullOf('lbo.returns-01')).toMatch(row(String(n), '2.5x', pct(irr(200, 500, n), d)));
  expect(irr(200, 500, 10)).toBeLessThan(0.1);
  proves('lbo.returns-01', { short: ['2.5 times', `about ${pct(irr(200, 500), 0)}`, `it’s ${pct(irr(200, 500, 3), 0)}`, 'under 10%'], full: [pct(irr(200, 500, 7), 0), pct(irr(200, 500, 10)), `is ${pct(280 / 200 - 1, 0)}`, `is ${$(280 - 200)}`, $(500 - 200)], trap: [pct(500 / 200 - 1, 0), pct(1.5 / 5, 0), pct(irr(200, 500), 0)] }, ['$200m', '$500m', '2.5', '2.5x', '$280m', '10%']);
});

it('lbo.returns-02: double and triple', () => {
  const r = (m: number, n = 5): number => irr(1, m, n), grow = range(4).map((i) => (1.15 ** (i + 2)).toFixed(2));
  for (const [name, m] of [['2x', 2], ['2.5x', 2.5], ['3x', 3]] as const) expect(fullOf('lbo.returns-02')).toMatch(row(name, ...[3, 5, 7].map((n) => pct(r(m, n), 0))));
  expect(72 / 5).toBeGreaterThan(14); expect(72 / 5).toBeLessThan(15); expect(Math.round(114 / 5)).toBe(23);
  // The rule of 72 is right to a hundredth of a year at 8%, and low by about half a point at 15%.
  expect(Math.log(2) / Math.log(1.08)).toBeCloseTo(72 / 8, 1);
  proves('lbo.returns-02', { short: [pct(r(2)), pct(r(3)), `two times is ${pct(r(2), 0)}`, `half is ${pct(r(2.5), 0)}`, `three is ${pct(r(3), 0)}`, `four is ${pct(r(4), 0)}`], full: [...[2, 2.5, 3].flatMap((m) => [3, 5, 7].map((n) => pct(r(m, n), 0))), pct(r(2)), ...grow], points: [pct(r(2), 0), pct(r(3), 0)], follow: [`About ${pct(r(2, 3), 0)}`, `is ${72 / 3}`, (1.2 ** 5).toFixed(2)], options: [pct(r(2)), pct(r(3)), pct(1 / 5, 0), pct(2 / 5, 0)] }, ['72', '14', '114', '23', '2x', '2.5x', '3x', '8%', '1.15', '100%', '1.2', '10%', '2.5']);
});

it('lbo.returns-03: fast or slow', () => {
  const need = irr(2, 3, 3);
  for (const r of [0.05, 0.1, 0.145, 0.2]) expect(fullOf('lbo.returns-03')).toMatch(row(`${pct(r)} a year`, $(200 * (1 + r) ** 3, 0)));
  proves('lbo.returns-03', { short: [`is ${pct(irr(1, 2, 3), 0)}`, `is ${pct(irr(1, 3, 6), 0)}`, `earn ${pct(need)}`], full: [0.05, 0.1, 0.145, 0.2].map((r) => $(200 * (1 + r) ** 3, 0)), points: [pct(irr(1, 2, 3), 0), pct(irr(1, 3, 6), 0), pct(need)], follow: ['2.5 times', `from ${pct(irr(200, 500), 0)} to ${pct(irr(200, 500, 7), 0)}`] }, ['$100m', '$300m', '$200m', '5%', '10%', '$500m']);
});

it('lbo.returns-04: what is left after fees', () => {
  const end = 100 * 1.22 ** 5, paid = 100 + 5 * 2, profit = end - paid, carry = profit * 0.2, back = end - carry, net = irrOf([-102, -2, -2, -2, -2, back]), mixed = (4 * 3) / 5;
  expect(net).toBeGreaterThan(0.165);
  expect(net).toBeLessThan(0.175);
  proves('lbo.returns-04', { short: [`about ${pct(net, 0)}`], full: [`${pct(irr(1, 3), 0)} a year`, `${mixed} times`, `or ${pct(irr(1, mixed), 0)}`, $(end, 0), $(paid), $(profit, 0), $(carry, 0), $(back, 0), `about ${pct(net, 0)}`, `${irr(1, 2.5).toFixed(2).slice(2)}%`], follow: [pct(irr(1, 2.5), 0), pct(irr(1, 2.5, 8), 0)] }, ['20%', '22%', '$100m', '2%', '2.5', '15%']);
});

it('lbo.returns-05: the most you can pay', () => {
  const end = 700 - 200, puts = (r: number): number => end / (1 + r) ** 5, pays = (r: number): number => puts(r) + 300;
  for (const r of [0.15, 0.2, 0.25]) expect(fullOf('lbo.returns-05')).toMatch(row(pct(r, 0), $(puts(r), 0), $(pays(r), 0), x(pays(r) / 50)));
  const loan = (700 - paydown(350, CASH, 0.06)) / 1.2 ** 5 + 350 - pays(0.2), need = 250 * 1.2 ** 5;
  expect(irr(250, end)).toBeCloseTo(0.15, 2);
  proves('lbo.returns-05', {
    short: [$(end), $(500 / 2.5), `put in ${$(puts(0.25), 0)}`, $(pays(0.25), 0)], full: [$(end), (1.2 ** 5).toFixed(2), ...[0.15, 0.2, 0.25].flatMap((r) => [$(puts(r), 0), $(pays(r), 0), x(pays(r) / 50)]), `${$(pays(0.15) - pays(0.2), 0)} more`, `about ${$(pays(0.2) - 15, 0)}`], points: [$(end), '2.5'],
    trap: [$(700 / 1.2 ** 5, 0)], follow: [$(need, 0), `another ${$(Math.round((need - end) / 10) * 10)}`, `about ${$(loan, 0)} more`], options: [$(end), 'About $280m'],
  }, ['$700m', '$200m', '$300m', '20%', '25%', '15%', '$50m', '$15m', '$550m', '$350m']);
  expect(700 / 1.2 ** 5).toBeCloseTo(280, -1);
});

it('lbo.returns-06: what matters most', () => {
  const dearer = 700 - paydown(300, CASH, 0.1 * (1 - T)), geared = 700 - paydown(350, CASH, 0.06), nine = 9 * 70 - 200;
  expect(63 * 10 - 200).toBe(nine);
  const lines: [string, number, number, number, number][] = [['None', 200, 500, 5, 1], ['Two years later, same price', 200, 500, 7, 1], ['Pay 11x', 250, 500, 5, 1], ['Sell at 9x', 200, nine, 5, 2], ['EBITDA 10% lower at the end', 200, nine, 5, 2], ['Interest 2 points higher', 200, dearer, 5, 1]];
  for (const [name, put, back, n, d] of lines) expect(fullOf('lbo.returns-06')).toMatch(row(name, $(put), $(back, 0), x(back / put, d), fixed(irr(put, back, n))));
  proves('lbo.returns-06', { short: [`about ${pct(irr(200, 500), 0)}`, `falls to ${pct(irr(250, 500), 0)}`, `it’s ${pct(irr(200, nine))}`, `it’s ${pct(irr(200, 500, 7), 0)}`, `to ${pct(irr(200, dearer), 0)}`], full: lines.flatMap(([, put, back, n, d]) => [$(back, 0), x(back / put, d), fixed(irr(put, back, n))]).concat([pct(50 / 500, 0), pct(50 / 200, 0)]), follow: [`about ${pct(irr(150, geared), 0)}`] }, ['$200m', '$500m', '$50m', '10%', '$300m', '$700m', '$250m', '11x', '9x', '$70m', '20%']);
});

it('lbo.returns-07: from the price to the fund', () => {
  const owners = 700 - 200 + 20 - 10, managers = owners * 0.1, fund = owners - managers;
  for (const [name, v] of [['For all the owners', owners], ['The fund', fund]] as const) expect(fullOf('lbo.returns-07')).toMatch(row(name, String(v)));
  proves('lbo.returns-07', { short: [$(fund), $(owners), $(managers), `${fund / 180} times`, `like ${(owners / 180).toFixed(1)}`], full: [owners, `(${managers})`, fund], points: [$(owners), $(fund)], options: [$(fund), $(owners), $(700 - 70 - 200), $((owners + 10) * 0.9)] }, ['$700m', '$200m', '$20m', '$10m', '10%', '$180m', '700', '200', '20', '$30m', '20%', '8%', '90%']);
});

// ---------------------------------------------------------------- at a table

it('lbo.paper-01: in your head', () => {
  const price = 8 * 50, debt = 5 * 50, check = price - debt, last = 50 * 1.1 ** 5, sale = 8 * last, left = debt - 5 * 15, out = sale - left, rough = 8 * 80 - left, seven = 7 * 80 - left;
  const f = (v: number): string => `$${v.toFixed(1)}m`;
  for (const [name, a, b] of [['Price', $(price), f(price)], ['Your check', $(check), f(check)], ['EBITDA in year five', '$80m', f(last)], ['Sale', $(8 * 80), f(sale)], ['Debt left', $(left), f(left)], ['You get', $(rough), f(out)], ['Times your money', x(rough / check), x(out / check)], ['Yearly return', 'about 25%', pct(irr(check, out))]] as const) expect(fullOf('lbo.paper-01')).toMatch(row(name, a, b));
  proves('lbo.paper-01', {
    short: [$(price), $(debt), $(check), 'about 1.6 times', $(8 * 80), $(debt - left), $(left), `about ${$(rough)}`], full: ['3.1x', pct(irr(check, out)), f(last), f(sale), f(out), f(price), f(check), f(left), '1.6 times'], points: [$(price), $(debt), $(check), $(640), $(left), x(rough / check, 0)],
    follow: [`get ${$(price - left)}`, `${(price - left) / check} times`, `about ${pct(irr(check, price - left), 0)}`, $(7 * 80), $(seven), `about ${(seven / check).toFixed(1)} times`, `around ${pct(irr(check, seven), 0)}`], options: [`About ${pct(irr(check, sale), 0)}`, `About ${pct(irr(check, price - left), 0)}`],
  }, ['$50m', '10%', '$15m', '$80m', '25%', '1.1']);
  expect(irr(check, rough)).toBeCloseTo(0.25, 1);
});

/** The paper deal with a pen: EBITDA up $5m a year, $250m of debt at 8%. `flat` keeps interest on the opening debt. */
const penDeal = (flat: boolean) => {
  const ebitda = range(5).map((i) => 55 + 5 * i);
  const debt = ebitda.reduce((d, e) => d - (e - 10 - 0.08 * (flat ? 250 : d)) * (1 - T) - 10 + 10, 250);
  return { ebitda, debt, out: 9 * 75 - debt };
};

it('lbo.paper-02: with a pen', () => {
  const { ebitda, debt, out } = penDeal(true), real = penDeal(false), before = ebitda.map((e) => e - 10 - 20), after = before.map((b) => b * (1 - T)), eight = 8 * 75 - debt;
  expect(fullOf('lbo.paper-02')).toMatch(row('EBITDA', ...ebitda.map(String), String(sum(ebitda))));
  expect(fullOf('lbo.paper-02')).toMatch(row('Before tax', ...before.map(String), String(sum(before))));
  expect(fullOf('lbo.paper-02')).toMatch(row('After tax', ...after.map(String), String(sum(after))));
  expect(250 - sum(after)).toBeCloseTo(debt, 9);
  proves('lbo.paper-02', {
    short: [`About ${pct(irr(200, out), 0)} a year`, $(9 * 50), $(450 - 250), $(sum(ebitda)), $(250 * 0.08), $(5 * 20), $(sum(before)), $(sum(after), 0), $(debt, 0), $(9 * 75), $(out, 0), `${(out / 200).toFixed(1)} times`], full: [250, 675, '119 is 556', 131, `say ${pct(irr(200, out), 0)}`, '(100)', '(20)', '(50)', ...before, ...after, 175, 131.25, ...ebitda, 325, 200],
    points: [$(200), $(450), $(sum(after), 0), $(9 * 75), $(debt, 0), x(out / 200), pct(irr(200, out), 0)], follow: [`about ${$(real.debt, 0)}`, $(debt, 0), `from ${pct(irr(200, out))} to ${pct(irr(200, real.out))}`, $(8 * 75), $(eight, 0), `${(eight / 200).toFixed(1)} times`, `about ${pct(irr(200, eight), 0)}`],
  }, ['$50m', '$5m', '$250m', '8%', '$10m', '25%', '$55m', '$75m', '2.5', '20%', '25%']);
});

it('lbo.paper-03: the order of steps', () => {
  for (const g of [0.05, 0.07, 0.1, 0.15]) expect(fullOf('lbo.paper-03')).toMatch(row(pct(g, 0), `${((1 + g) ** 5).toFixed(2)} times`));
  proves('lbo.paper-03', { short: [$(400 - 250)], full: [0.05, 0.07, 0.1, 0.15].map((g) => ((1 + g) ** 5).toFixed(2)) }, ['$400m', '$250m', '5%', '7%', '10%', '15%']);
});

it('lbo.paper-04: which way the shortcuts push', () => {
  const [flat, real] = [true, false].map((f) => irr(200, penDeal(f).out)), fees = irr(200 + 15, 500), wc = irr(200, 500 - 5 * 2), managers = irr(200, 500 - 0.1 * 300), together = irr(215, 490 - 0.1 * (490 - 215)), base = irr(200, 500);
  for (const [name, dir, v] of [['Interest on the opening debt every year', 'too low', `${pct(flat)} should be ${pct(real)}`], ['No fees, when they were $15m', 'too high', pct(fees)], ['No working capital, when it takes $2m a year', 'too high', pct(wc)], ['Managers own 10% of the gain', 'too high', pct(managers)]] as const) expect(fullOf('lbo.paper-04')).toMatch(row(name, dir, v));
  expect(base - fees).toBeGreaterThan(0.015);
  expect(base - fees).toBeLessThan(0.02);
  expect(real - flat, 'the fees alone outweigh flat interest').toBeLessThan(Math.min(base - fees, base - managers));
  proves('lbo.paper-04', { short: [`down to ${(500 / 215).toFixed(1)}`, '2.5 times'], full: [pct(flat), pct(real), pct(fees), pct(wc), pct(managers), `take ${pct(base)} down to about ${pct(together, 0)}`] }, ['$15m', '$200m', '$500m', '$250m', '8%', '$2m', '10%']);
});

it('lbo.paper-05: one year of paydown', () => {
  const allowed = 0.3 * 80, capped = (80 - 10 - allowed) * T; // the limit on deducting interest, 30% of EBITDA
  const cash = (e: number): number => e - 30 - (e - 10 - 30) * T - 14 - 1, tax = (80 - 40) * T, none = 80 - cash(80) / (1 - T);
  expect(cash(none)).toBeCloseTo(0, 9);
  expect((80 - 40) * (1 - T) + 10 - 14 - 1).toBe(cash(80));
  proves('lbo.paper-05', {
    short: [`${$(cash(80))}.`, $(80 - 40), `tax is ${$(tax)}`, `That’s ${$(30 + tax + 14 + 1)}`], full: ['40', cash(80), 'Net income is 30', `so ${$(allowed)} here`, `tax is ${$(capped)} and ${$(80 - 30 - capped - 14 - 1)} is left`], points: [$(tax), $(cash(80))], trap: [$(cash(80) - 10)], follow: [$(25 * 0.1), `about ${$(2.5 * (1 - T))} more`, `about ${$(none, 0)}`, '75 cents', `about ${$(cash(80) / (1 - T), 0)}`],
    options: [$(cash(80)), $(cash(80) - 10), $(cash(80) + tax), $(80 - 30 - (80 - 30) * T - 15)],
  }, ['$80m', '$30m', '$10m', '$14m', '$1m', '25%', '80', '30', '14', '10%', '30%']);
});

it('lbo.paper-06: how fast EBITDA must grow', () => {
  const need = (m: number, paid: number): number => (m * 250 + 250 - paid) / 500, rate = (m: number, paid = 0): string => pct(need(m, paid) ** 0.2 - 1), later = 500 * 1.08 ** 5, mine = later - 250;
  for (const m of [2, 2.5, 3]) expect(fullOf('lbo.paper-06')).toMatch(row(`${m}x`, rate(m), rate(m, 100)));
  expect(need(3, 0)).toBe(2);
  proves('lbo.paper-06', { short: [`About ${pct(2 ** 0.2 - 1, 0)} a year`, $(500 / 2), $(3 * 250), '$1bn'], full: [2, 2.5, 3].flatMap((m) => [rate(m), rate(m, 100)]), points: [$(750), '$1bn', '15%'], follow: [$(750 + 150), pct(need(3, 100) - 1, 0), rate(3, 100), `about ${$(later, 0)}`, $(mine, 0), `${(mine / 250).toFixed(1)} times`, `about ${pct(irr(250, mine), 0)}`], options: [pct(irr(1, 3), 0), pct(2 / 5, 0)] }, ['$500m', '$250m', '$100m', '250', '500', '8%', '200%', '2x', '2.5x', '3x']);
  expect(2 ** 0.2 - 1).toBeCloseTo(0.15, 2);
});

// ---------------------------------------------------------------- the loans

it('lbo.debt-01: who gets what at $240m', () => {
  proves('lbo.debt-01', { short: [$(240 - 200), 'the fund gets nothing'], follow: [`average is ${pct((350 * 0.09 + 150 * 0.13) / 500)}`] }, ['$200m', '$100m', '$240m', '$350m', '$150m', '9%', '13%', '20%']);
});

it('lbo.debt-02: how each loan is paid back', () => {
  const a = [0.05, 0.05, 0.1, 0.15].map((f) => 200 * f), b = 200 * 0.01, last = { a: 200 - sum(a), b: 200 - 6 * b };
  [...a, last.a].forEach((v, i) => expect(fullOf('lbo.debt-02')).toMatch(row(String(i + 1), $(v), $(b))));
  expect(fullOf('lbo.debt-02')).toMatch(row('7', $(last.b)));
  proves('lbo.debt-02', { short: [`${$(b)} a year`], full: [...a, last.a, last.b].map((v) => $(v)), follow: [$(last.b)] }, ['$200m', '1%']);
});

it('lbo.debt-03: a normal year and a bad one', () => {
  const at = (turns: number, ebitda: number) => { const interest = turns * 50 * 0.1, tax = Math.max(0, ebitda - 10 - interest) * T; return { interest, tax, left: ebitda - 10 - interest - tax, cover: (ebitda - 10) / interest }; };
  const cells = [at(6, 50), at(6, 40), at(4, 50), at(4, 40)], none = (v: number): string => (v ? `(${v})` : '0');
  expect(fullOf('lbo.debt-03')).toMatch(row('Interest at 10%', ...cells.map((c) => `(${c.interest})`)));
  expect(fullOf('lbo.debt-03')).toMatch(row('Tax', ...cells.map((c) => none(c.tax))));
  expect(fullOf('lbo.debt-03')).toMatch(row('Left over', ...cells.map((c) => String(c.left))));
  const [six, , four, fourBad] = cells, cap = 0.3 * 50, profit = 50 - 10 - cap, bill = profit * T;
  expect(cap).toBeLessThan(six.interest);
  expect(bill - six.tax).toBeCloseTo(six.left / 2, 9);
  proves('lbo.debt-03', { short: [$(six.interest), $(six.left), $(four.interest), $(four.left), $(fourBad.left)], full: [`is ${six.cover.toFixed(1)} times`, `and ${four.cover.toFixed(1)} times`, six.tax, six.left], follow: [$(300 * 0.07), $(300 * 0.1), $(six.left), `so ${$(cap)} here`, `on ${$(profit)} of profit instead of ${$(50 - 10 - six.interest)}`, `from ${$(six.tax)} to ${$(bill, 2)}`] }, ['$50m', '$10m', '10%', '$40m', '50', '40', '30', '20', '15', '6x', '4x', '25%', '$300m', '7%', '$400m', '30%']);
});

it('lbo.debt-04: how far to the limit', () => {
  const at = 250 / 6;
  expect(250 / 50).toBe(5);
  proves('lbo.debt-04', { short: [`below about ${$(at, 0)}`, 'five times'], full: [pct(1 - at / 50, 0)], follow: [$(6 * 40), $(250 - 6 * 40), `about ${$(at - 40)} is enough`, `six times ${$(at)}`] }, ['$250m', '$50m', '$40m', '1%']);
});

it('lbo.debt-05: the cheap loan first', () => {
  const saves = (r: number): number => 50 * r, fine = 50 * 0.06, extra = saves(0.12) - saves(0.09);
  expect(fine / extra).toBeCloseTo(2, 9);
  proves('lbo.debt-05', { short: [`saves ${$(extra)} a year`, `pay ${$(fine)} up front`, 'two years'], full: [$(saves(0.09)), '$6.0m', '$3.0m'], follow: [pct(0.09 * (1 - T), 2)] }, ['9%', '12%', '$50m', '6%']);
  expect([saves(0.12), fine]).toEqual([6, 3]);
});

it('lbo.debt-06: interest on interest', () => {
  const owed = range(5).map((i) => 100 * 1.12 ** (i + 1)), pik = owed[4] - 100;
  owed.forEach((v, i) => expect(fullOf('lbo.debt-06')).toMatch(row(String(i + 1), `$${v.toFixed(1)}m`)));
  expect(12 * T).toBe(12 - 12 * (1 - T));
  proves('lbo.debt-06', { short: [$(owed[0]), `about ${$(owed[4], 0)}`], full: [...owed.map((v) => `$${v.toFixed(1)}m`), `is ${$(5 * 12)}`, `pays ${$(pik, 0)}`, `all ${$(owed[4], 0)}`], points: [$(owed[4], 0)], follow: [`falls by ${$(12 * (1 - T))}`, `the ${$(12 * T)} of tax`, `cash is up ${$(12 * T)}`, `are down ${$(12 * (1 - T))}`] }, ['$100m', '12%', '$12m', '25%']);
});

// ---------------------------------------------------------------- where the gain comes from

it('lbo.value-01: one thing at a time', () => {
  const at = (ebitda: number, times: number, owed: number) => ({ company: ebitda * times, owed, fund: ebitda * times - owed }), cases: [string, ReturnType<typeof at>][] = [['Nothing', at(50, 10, 300)], ['EBITDA grows to $60m', at(60, 10, 300)], ['$100m of debt is paid off', at(50, 10, 200)], ['It sells at 12 times', at(50, 12, 300)], ['All three', at(60, 12, 200)]];
  for (const [name, c] of cases) expect(fullOf('lbo.value-01')).toMatch(row(name, $(c.company), $(c.owed), $(c.fund), pct(irr(200, c.fund))));
  const gains = cases.map(([, c]) => c.fund - 200), all3 = gains[4];
  expect(gains.slice(1, 4)).toEqual([100, 100, 100]);
  proves('lbo.value-01', { short: [`worth ${$(gains[1])} more`, `that’s ${$(gains[2])} more`, `another ${$(gains[3])}`], full: [`gain ${$(all3)}`, `is ${$(all3 - 300)} more`, ...cases.flatMap(([, c]) => [$(c.company), $(c.fund), pct(irr(200, c.fund))])] }, ['$50m', '$300m', '$200m', '$60m', '$500m', '$10m']);
});

it('lbo.value-02: the gain, split', () => {
  const back = 11 * 70 - 200, gain = back - 200, growth = 20 * 10, turn = 1 * 70, repaid = 300 - 200, share = (v: number): string => pct(v / gain, 0);
  expect(growth + turn + repaid).toBe(gain);
  expect(20 * 11 + 50 + repaid).toBe(gain);
  for (const [name, v] of [['Growth', growth], ['Higher multiple', turn], ['Debt paid off', repaid]] as const) expect(fullOf('lbo.value-02')).toMatch(new RegExp(`${name}[^\\n]*\\${$(v)}[ \\t|]+${share(v)}`));
  expect(irr(200, back) - irr(200, 500)).toBeCloseTo(0.03, 2);
  proves('lbo.value-02', {
    short: [$(11 * 70), $(back), $(gain), `so ${$(growth)}`, `another ${$(turn)}`, `And ${$(repaid)}`], full: [`${back / 200} times`, `about ${pct(irr(200, back), 0)}`, share(growth), share(turn), share(repaid), `is ${$(20 * 11)}`, `is ${$(50)}`], trap: [$(20 * 11 + turn + repaid)], points: [$(back), $(gain), $(growth), $(turn), $(repaid)],
    follow: [$(growth), $(turn), `about ${pct(irr(200, 500), 0)}`, '2.5 times'], options: [$(20 * 11 + turn + repaid), $(growth + 50 + repaid), $(growth + turn)],
  }, ['$50m', '$300m', '$70m', '$200m', '$20m', '100%', '$500m']);
});

it('lbo.value-03: ten in, twelve out', () => {
  const at = (m: number) => ({ price: m * 70, fund: m * 70 - 200 }), two = [9, 11], line = (m: number): string[] => { const { price, fund } = at(m); return [$(price), $(fund), x(fund / 200, two.includes(m) ? 2 : 1), pct(irr(200, fund))]; };
  for (const m of [9, 10, 11, 12]) expect(fullOf('lbo.value-03')).toMatch(row(`${m}x`, ...line(m)));
  for (const m of [9, 10, 11]) expect(irr(200, at(m + 1).fund) - irr(200, at(m).fund)).toBeCloseTo(0.03, 1);
  const [ten, twelve] = [10, 12].map((m) => pct(irr(200, at(m).fund), 0));
  expect(Math.round((irr(200, at(12).fund) - irr(200, at(10).fund)) * 100)).toBe(6);
  proves('lbo.value-03', { short: [`makes ${ten} a year`, `shows ${twelve}`, `gives ${pct(irr(200, at(9).fund))}`], full: [9, 10, 11, 12].flatMap(line), points: [ten, twelve] }, ['$50m', '$70m', '$200m', '9x', '10x', '11x', '12x']);
});

it('lbo.value-04: no growth at two prices', () => {
  const cash = (50 - 10) * (1 - T), left = [paydown(300, cash, 0.06), paydown(200, cash, 0.06)], gets = [500 - left[0], 300 - left[1]];
  expect(cash).toBe(30);
  for (const [name, a, b] of [['The business earns on that price', pct(cash / 500, 0), pct(cash / 300, 0)], ['Debt after five years', $(left[0], 0), $(left[1], 0)], ['The fund gets', $(gets[0], 0), $(gets[1], 0)], ['IRR', pct(irr(200, gets[0]), 0), pct(irr(100, gets[1]), 0)]] as const) expect(fullOf('lbo.value-04')).toMatch(row(name, a, b));
  expect((200 - left[1]) / 200).toBeCloseTo(0.5, 1);
  expect(gets[1] / 100).toBeCloseTo(2, 1);
  const shrink = (debt: number): number => range(5).reduce((d, i) => d * 1.06 - (48 - 2 * i - 10) * (1 - T), debt), low = 6 * 40 - shrink(200);
  expect(10 * 40 - shrink(300)).toBeLessThan(200);
  proves('lbo.value-04', {
    short: [`pays off ${$(300 - left[0], 0)}`, `becomes ${$(gets[0], 0)}`, `only ${pct(irr(200, gets[0]), 0)}`, `that’s ${pct(irr(100, gets[1]), 0)}`], full: [$(left[0], 0), $(left[1], 0), $(gets[0], 0), $(gets[1], 0), pct(cash / 300, 0)], points: [pct(irr(200, gets[0]), 0), pct(irr(100, gets[1]), 0)], follow: [`about ${$(low, 0)}`, `around ${pct(irr(100, low), 0)}`],
  }, ['$50m', '$30m', '$300m', '8%', '$200m', '$100m', '$500m', '10x', '6x', '$2m']);
  // The buyout engine, given the same two deals
  const deal = (price: number, turns: number): LboInput => ({ revenue: 250, ebitda: 50, price, debt: [loan('termB', { turns, rate: 0.08, fee: 0, discount: 0, repay: 0, sweep: true })], plan: { growth: 0, capex: 0.04, depreciation: 0.04 } });
  expect(runLbo(deal(10, 6)).irr).toBeCloseTo(irr(200, gets[0]), 6);
  expect(runLbo(deal(6, 4)).irr).toBeCloseTo(irr(100, gets[1]), 6);
});

it('lbo.value-05: a dollar of EBITDA and a dollar of debt', () => {
  const grown = 1.06 ** 5, yearly = sum(range(5).map((i) => 1.06 ** i)), same = (50 * grown) / (10 + (1 - T) * yearly);
  for (const m of [4, 5, 10, 12]) expect(fullOf('lbo.value-05')).toMatch(row(`${m}x`, $(10 * m), '$50m'));
  expect(same / 50).toBeLessThan(0.1);
  proves('lbo.value-05', { short: [`worth ${$(10 * 10)} more`], full: [`about ${$(50 * grown, 0)} lower`, `make ${$(same)}`, $(10 * 4), $(10 * 12)], points: [$(100)], follow: [$(3 * 10), $(4 * 10)], options: [$(100)] }, ['$10m', '$50m', '4x', '5x', '10x', '12x', '8%', '10%', '$3m']);
});

it('lbo.value-06: five small ones', () => {
  const cost = 5 * 4 * 6, worth = 5 * 4 * 10, gain = worth - cost;
  expect(20 - cost * 0.08).toBeGreaterThan(0);
  proves('lbo.value-06', { short: [$(cost), $(20), $(worth), `that’s ${$(gain)}`], full: [$(cost), $(worth), $(gain), `about ${pct(irr(200, 500), 0)} a year`, `about ${pct(irr(200, 500 + gain), 0)}`], trap: [$(gain)], follow: [$(cost * 0.08), $(worth - 20 * 9)] }, ['$4m', '6x', '10x', '$200m', '$500m', '8%', '$120m', '$20m']);
});

it('lbo.value-07: from $50m to $70m', () => {
  const sales = 250 * 1.05 ** 5, grown = sales * 0.2, both = sales * 0.22;
  expect((grown - 50) / (both - 50)).toBeCloseTo(2 / 3, 1);
  for (const [name, a, b, c] of [['Sales', '$250m', $(sales, 0), $(sales, 0)], ['EBITDA', '$50m', $(grown, 0), $(both, 0)], ['Value at 10x', '$500m', $(grown * 10, 0), $(both * 10, 0)]] as const) expect(fullOf('lbo.value-07')).toMatch(row(name, a, b, c));
  proves('lbo.value-07', {
    short: [$(sales, 0), `about ${$(grown, 0)}`, `about ${$(both, 0)}`], full: [$(sales, 0), $(grown, 0), $(both, 0), $(grown * 10, 0), $(both * 10, 0), `worth ${$((both - grown) * 10, 0)} here`, $(250 * 0.01)], points: [`about ${$(grown - 50, 0)}`, $(both - grown, 0)],
    follow: [$(both - grown), $(250 * 0.03), pct(7.5 / 50, 0), $(57.5), $(75)],
  }, ['$50m', '$70m', '$250m', '20%', '22%', '5%', '10x', '$500m', '1%', '3%']);
  // The engine splits the gain the same way: growth at the old margin, then margin on the new sales
  const parts = valueBridge(runLbo({ revenue: 250, ebitda: 50, price: 10, debt: [loan('termB', { turns: 6 })], plan: { growth: 0.05, margin: 0.22 } })).parts, of = (id: string): number => parts.find((p) => p.id === id)!.value;
  expect(of('revenue')).toBeCloseTo((grown - 50) * 10, 6);
  expect(of('margin')).toBeCloseTo((both - grown) * 10, 6);
});

// ---------------------------------------------------------------- the way out

it('lbo.exit-01: ways out', () => {
  proves('lbo.exit-01', { short: [$(700 - 200)] }, ['$700m', '$200m']);
});

it('lbo.exit-02: a dividend from new debt', () => {
  const paid = 60 * 6 - 240, later = paid * 1.06 ** 2, last = 700 - 200 - later, flows = [-200, 0, 0, paid, 0, last], poor = 400 - 200 - later;
  expect(240 / 60).toBe(4);
  for (const [name, a, b] of [['Debt left', '$200m', $(200 + later, 0)], ['The fund gets in year five', '$500m', $(last, 0)], ['Total back', '$500m', $(paid + last, 0)], ['MOIC', '2.5x', x((paid + last) / 200)], ['IRR', pct(irr(200, 500)), pct(irrOf(flows))]] as const) expect(fullOf('lbo.exit-02')).toMatch(row(name, a, b));
  // It pays only when the deal earns more than the new debt costs
  const slow = 200 * 1.05 ** 5;
  expect(irrOf([-200, 0, 0, paid, 0, slow - later])).toBeLessThan(0.05);
  proves('lbo.exit-02', {
    short: [`extra ${$(paid)}`, `get ${$(last, 0)}`, `from ${pct(irr(200, 500), 0)} to about ${pct(irrOf(flows), 0)}`, `from 2.5 to ${((paid + last) / 200).toFixed(1)}`], full: [$(200 + later, 0), $(last, 0), $(paid + last, 0), '2.4x', pct(irr(200, 500)), pct(irrOf(flows)), `about ${$(later - paid, 0)} after tax`, `the ${$(500 - paid - last, 0)} missing`, `has ${pct(paid / 200, 0)} of its money`],
    follow: [pct(0.08 * (1 - T), 0), `owes ${$(200 + later, 0)}`, `less ${$(200 + later, 0)} is ${$(poor, 0)}`, `${$(poor + paid, 0)} on $200m`, `had ${$(400 - 200)}`], options: [pct(paid / 200, 0)],
  }, ['$200m', '$60m', '$240m', '$500m', '$700m', '2.5x', '$120m', '5%', '$400m']);
  // The buyout engine moves both numbers the same way
  const base: LboInput = { revenue: 250, ebitda: 50, price: 10, debt: [loan('termB', { turns: 6, rate: 0.08, fee: 0, discount: 0 })], plan: { growth: 0.0696, capex: 0.03, depreciation: 0.03 } }, without = runLbo(base), recap = runLbo({ ...base, recap: { year: 3, leverage: 6, loan: loan('seniorNotes', { id: 'new', rate: 0.08, fee: 0, discount: 0, call: [] }) } });
  expect(recap.irr!).toBeGreaterThan(without.irr!);
  expect(recap.moic!).toBeLessThan(without.moic!);
});

it('lbo.exit-03: in one day or in pieces', () => {
  const flat = [150, 175, 175], up = [150, 175 * 1.1, 175 * 1.21], rate = (xs: number[]): number => irrOf([-200, 0, 0, 0, 0, ...xs]);
  expect(sum(flat)).toBe(500);
  for (const [i, year] of ['five', 'six', 'seven'].entries()) expect(fullOf('lbo.exit-03')).toMatch(row(`Year ${year}`, ...(i ? [] : ['$500m']), $(flat[i], 0), $(up[i], 0)));
  proves('lbo.exit-03', { short: [`that’s ${pct(rate(flat))} a year instead of ${pct(irr(200, 500), 0)}`], full: [...flat.map((v) => $(v)), ...up.map((v) => $(v, 0)), pct(irr(200, 500)), pct(rate(flat)), pct(rate(up))], points: [pct(irr(200, 500), 0), pct(rate(flat))] }, ['$500m', '$200m', '10%', '180', '1995', '2014']);
  expect(rate(up)).toBeLessThan(irr(200, 500));
});

it('lbo.exit-04: an early offer', () => {
  const soFar = irr(200, 390, 3), wait = irr(390, 500, 2), more = irr(390, 600, 2);
  expect(irr(200, 600)).toBeLessThan(soFar);
  proves('lbo.exit-04', {
    short: [`${390 / 200} times`, `${pct(soFar, 0)} a year so far`, `about ${pct(wait, 0)} a year`], full: [x(390 / 200, 2), pct(soFar), pct(irr(200, 500)), `${$(500 - 390)} more`, x(500 / 390, 2), pct(wait), `about ${pct(irr(390, 560, 2), 0)}`, pct(wait, 0)], points: [pct(wait, 0), pct(soFar, 0)], trap: [`beats ${pct(irr(200, 500), 0)}`, `under ${pct(soFar, 0)}`, `earn ${pct(more, 0)}`],
    options: [`about ${pct(wait, 0)}`, `is ${pct(wait)}`, '2.5 times', '1.95 times'],
  }, ['$200m', '$500m', '$390m', '20%', '2.5x', '$560m', '$600m', '30%', '25%']);
});

it('lbo.exit-05: the same growth again', () => {
  const price = 70 * 10, borrows = 70 * 6, check = price - borrows, wants = check * 2.5, worth = wants + 300, need = worth / 10;
  proves('lbo.exit-05', { short: [`about ${$(need)}`, `${pct(irr(70, need), 0)} a year`], full: [$(price), $(borrows), $(check), $(wants), '$1bn', $(need), '7.0%', pct(irr(70, need))] }, ['$50m', '$70m', '2.5', '$500m', '$300m', '$200m']);
  expect(worth).toBe(1000);
  expect(irr(50, 70)).toBeCloseTo(0.07, 3);
  expect(200 * 2.5).toBe(500);
});

it('lbo.exit-06: who could pay', () => {
  expect(700 - 70 * 6).toBeCloseTo(280, 9);
  expect(7000 - 700 * 6).toBeCloseTo(2800, 9);
  proves('lbo.exit-06', { full: [`about ${$(70 * 6)}`] }, ['$200m', '$500m', '$700m', '$300m', '$7bn', '$3bn']);
});

// ---------------------------------------------------------------- nothing left out

it('has a sum behind every question', () => {
  expect(all.map((q) => q.id).filter((id) => !proved.has(id))).toEqual([]);
});
