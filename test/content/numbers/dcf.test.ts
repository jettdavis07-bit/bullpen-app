/**
 * Works out every figure in the discounted cash flow answers and checks that the words say it.
 * `proves` also lists any figure in a question that is neither worked out nor given, so a slip anywhere in the text shows up.
 */
import { expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { say } from '~/core/fmt';
import { range, sum } from '~/core/num';
import { questions as capm } from '~/content/questions/dcf/capm';
import { questions as discount } from '~/content/questions/dcf/discount';
import { questions as fcf } from '~/content/questions/dcf/fcf';
import { questions as levered } from '~/content/questions/dcf/levered';
import { questions as sens } from '~/content/questions/dcf/sens';
import { questions as tv } from '~/content/questions/dcf/tv';
import { questions as wacc } from '~/content/questions/dcf/wacc';
import { apv, leveredDcf, project, sensitivity, valueDcf, type DcfInput } from '~/finance/dcf';
import { annuity, irr as irrOf, npv as npvOf, perpetuity } from '~/finance/tvm';
import { costOfEquity, peerBeta, relever, unlever as strip, wacc as weighted } from '~/finance/wacc';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...fcf, ...capm, ...wacc, ...tv, ...discount, ...sens, ...levered];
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
const T = 0.25;
/** What `x` in `years` years is worth today. */
const pv = (x: number, rate: number, years: number): number => x / (1 + rate) ** years;
/** A cash flow of `next` a year from now, growing for ever. */
const forever = (next: number, rate: number, growth = 0): number => next / (rate - growth);
const freeCash = (o: { ebitda: number; da: number; capex: number; nwc?: number }): number => (o.ebitda - o.da) * (1 - T) + o.da - o.capex - (o.nwc ?? 0);

// ---------------------------------------------------------------- free cash flow

it('dcf.fcf-01: a whole DCF', () => {
  const r = 0.1, g = 0.02, flows = range(5).map((i) => 22 * 1.1 ** i), each = flows.map((f, i) => pv(f, r, i + 1));
  each.forEach((v) => expect(v).toBeCloseTo(20, 9));
  const tv = forever(flows[4] * (1 + g), r, g), tvNow = pv(tv, r, 5), ev = sum(each) + tvNow, equity = ev - 55, price = equity / 10;
  proves('dcf.fcf-01', { short: [$(sum(each)), $(tvNow), $(ev), $(equity), `$${price.toFixed(0)} a share`], full: [$(flows[4]), $(tv, 0), $(each[0]), $(sum(each)), $(tvNow), $(ev), $(equity), `$${price.toFixed(0)} each`], follow: [$(tvNow), $(ev), pct(tvNow / ev, 0)] }, ['$55m', '$22m', '10%', '2%', '10m']);
});

it('dcf.fcf-02: revenue down to free cash flow', () => {
  const ebitda = 500 - 380, ebit = ebitda - 20, taxed = ebit * (1 - T), f = freeCash({ ebitda, da: 20, capex: 30, nwc: 5 });
  proves('dcf.fcf-02', {
    short: [$(ebitda), $(ebit), $(taxed), `${$(f)}.`], full: [ebitda, ebit, `(${ebit * T})`, taxed, f], points: [$(ebit), $(taxed), $(f)],
    follow: [$(freeCash({ ebitda, da: 20, capex: 30, nwc: -5 })), $(62 - 50)],
    options: [$(f), $(freeCash({ ebitda, da: 20, capex: 30, nwc: -5 })), $(ebitda * (1 - T) - 30 - 5), $(taxed - 30 - 5), $(ebit * T)],
  }, ['$500m', '$380m', '$20m', '$30m', '$5m', '25%', '500', '380', '20', '30', '$50m', '$62m']);
});

it('dcf.fcf-03: same EBITDA, different cash', () => {
  const broker = freeCash({ ebitda: 100, da: 4, capex: 4 }), trucks = freeCash({ ebitda: 100, da: 60, capex: 60 });
  expect(broker / trucks).toBeGreaterThan(2);
  proves('dcf.fcf-03', { short: [$(broker), $(trucks)], full: [$(broker), $(trucks), $(96 * T), $(40 * T)], points: [$(broker), $(trucks)] }, ['$100m', '$4m', '$60m', '25%']);
});

it('dcf.fcf-04: interest counted twice', () => {
  const right = forever(60, 0.1), interest = 200 * 0.08, after = interest * (1 - T), wrong = forever(60 - after, 0.1);
  proves('dcf.fcf-04', { short: [$(right)], full: [$(interest), $(after), $(60 - after), $(right), $(wrong), $(right - 200), $(wrong - 200), $(right - wrong)] }, ['$60m', '10%', '$200m', '8%', '$50m']);
});

it('dcf.fcf-05: the tax the model charges', () => {
  const ebit = 100, interest = 250 * 0.08, real = (ebit - interest) * T, model = ebit * T;
  expect(model - real).toBeCloseTo(interest * T, 9);
  proves('dcf.fcf-05', { ask: [$(real), $(model)], short: [$(model), $(interest), $(ebit - interest), $(real), $(model - real)], full: [$(interest), $(ebit - interest), $(real), $(model), pct(0.08 * (1 - T)), $(interest * (1 - T)), $(model - real)], points: [$(model - real), $(interest)] }, ['$100m', '25%', '$250m', '8%', '21%']);
});

it('dcf.fcf-06: up from net income', () => {
  const ni = 60, interest = 20, back = interest * (1 - T), clean = ni + back, f = clean + 30 - 40 - 10, pretax = ni / (1 - T), ebit = pretax + interest, cfo = ni + 30 - 10;
  expect(ebit * (1 - T)).toBeCloseTo(clean, 9);
  expect(freeCash({ ebitda: ebit + 30, da: 30, capex: 40, nwc: 10 })).toBeCloseTo(f, 9);
  expect(cfo + back - 40).toBeCloseTo(f, 9);
  proves('dcf.fcf-06', {
    short: [`${$(f)}.`, $(interest * T), $(back), $(clean)], full: [f, back, clean, $(pretax), $(ebit), $(interest * T)], points: [$(back), $(f)], follow: [$(cfo), $(back), $(f)],
    options: [$(f), $(f + interest - back), $(f - back), $(f + 20)],
  }, ['$60m', '60', '$20m', '20', '$30m', '30', '$40m', '40', '$10m', '25%']);
});

it('dcf.fcf-07: stock pay', () => {
  proves('dcf.fcf-07', { short: [$(100 + 20), pct(20 / 100)], full: [100 + 2 * 10, pct(100 / 120, 0)], points: ['20%'] }, ['$100m', '$20m', '100']);
});

it('dcf.fcf-08: stopping the forecast too early', () => {
  const r = 0.1, last = 0.03, growth = range(10).map((i) => 0.2 - ((0.2 - last) / 9) * i);
  const flows = growth.reduce<number[]>((xs, g) => [...xs, (xs.at(-1) ?? 10) * (1 + g)], []);
  const worth = (years: number): number => sum(flows.slice(0, years).map((f, i) => pv(f, r, i + 1))) + pv(forever(flows[years - 1] * (1 + last), r, last), r, years);
  proves('dcf.fcf-08', { short: [`${pct(growth[4], 0)} a year`], full: [$(worth(10), 0), $(worth(5), 0), `${pct(1 - worth(5) / worth(10), 0)} too low`, `still growing ${pct(growth[4], 0)}`] }, ['$10m', '20%', '3%', '10%']);
});

it('dcf.fcf-09: zero free cash flow', () => {
  const tax = (100 - 40) * T, capex = 75, upkeep = 40, now = 100 - tax - capex - 10, flat = 100 - tax - upkeep;
  expect(now).toBe(0);
  proves('dcf.fcf-09', { short: [$(tax), $(capex - upkeep), $(flat)], full: [$(100 - 40), $(tax), $(capex - upkeep), $(flat), $(flat * 0.2)] }, ['$100m', '$10m', '$75m', '$40m', '25%', '20%', '5%']);
});

it('dcf.fcf-10: past losses', () => {
  const cap = 50 * 0.8, used = [cap, cap, 100 - 2 * cap], saved = used.map((u) => u * T), now = saved.map((s, i) => pv(s, 0.1, i + 1));
  proves('dcf.fcf-10', { short: [$(100 * T), $(used[0]), $(used[2]), $(saved[0]), $(saved[2]), $(sum(now), 0)], full: [$(cap), ...now.map((v) => $(v)), $(sum(now)), $(100 * T), $(sum(now), 0)], points: [$(100 * T), $(sum(now), 0)] }, ['$100m', '$50m', '25%', '80%', '10%', '2018']);
});

it('dcf.fcf-11: what the plan claims', () => {
  const sales = 200 * 1.2 ** 5, plan = sales * 0.25, now = 200 * 0.15, calm = 200 * 1.1 ** 5 * 0.18;
  expect(plan / now).toBeCloseTo(4.1, 1);
  expect(calm / plan).toBeLessThan(0.5);
  proves('dcf.fcf-11', { short: ['about $500m', $(plan, 0), $(now), 'four times'], full: [$(sales, 0), $(now), $(plan, 0), $(calm, 0)] }, ['$200m', '20%', '15%', '25%', '10%', '18%', '6%', '19%']);
});

// ---------------------------------------------------------------- cost of equity

/** CAPM at the risk-free rate and premium these questions use. */
const RF = 0.04, PREMIUM = 0.05;
const capmRate = (beta: number, rf = RF, premium = PREMIUM): number => rf + beta * premium;
const unlever = (beta: number, debtToEquity: number): number => beta / (1 + (1 - T) * debtToEquity);
const lever = (beta: number, debtToEquity: number): number => beta * (1 + (1 - T) * debtToEquity);
const middle = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

it('dcf.capm-01: the cost of equity', () => {
  const beta = 1.2, ke = capmRate(beta), market = RF + PREMIUM;
  proves('dcf.capm-01', { short: [`4% plus ${pct(beta * PREMIUM, 0)}`, `about ${pct(ke, 0)}`], full: [`is ${pct(beta * PREMIUM, 0)}`, `is ${pct(ke, 0)}`, 'a fifth more'], trap: [pct(market, 0), pct(RF + beta * market)], follow: [`is ${pct(2 / 40, 0)}`, `makes ${pct(2 / 40 + 0.04, 0)}`] }, ['4%', '1.2', '5%', '$2', '$40']);
});

it('dcf.capm-02: what beta does to the cost of equity', () => {
  proves('dcf.capm-02', { short: [`about ${pct(1.5 * 0.1, 0)}`], full: [0.5, 1, 1.5].map((b) => `${(capmRate(b) * 100).toFixed(1)}%`), follow: [pct(-0.2 * -PREMIUM, 0), pct(capmRate(-0.2), 0)], options: [pct(0.15, 0)] }, ['1.5', '10%', '0.5', '1.0', '4%', '5%', '50%', '0.2']);
});

it('dcf.capm-03: debt out, debt in', () => {
  const business = unlever(1.3, 0.4), ours = lever(business, 0.2);
  expect(1 + 0.75 * 0.4).toBeCloseTo(1.3, 9);
  proves('dcf.capm-03', { short: [business.toFixed(1), ours.toFixed(2)], full: [pct(20 / 100, 0), $(100 - 40), $(80 - 40), pct(20 / 60, 0), business.toFixed(1), ours.toFixed(2)], points: [`1.3 to ${business.toFixed(1)} to ${ours.toFixed(2)}`] }, ['1.3', '40%', '25%', '20%', '$100m', '$40m', '$80m', '0.75']);
});

it('dcf.capm-04: a beta for a private company', () => {
  const peers = [[1.04, 0.4], [1.15, 0.2], [1.2, 0]], clean = peers.map(([b, d]) => unlever(b, d)), mid = middle(clean), beta = lever(mid, 0.4), raw = sum(peers.map((p) => p[0])) / 3;
  proves('dcf.capm-04', { short: [...clean.map((b) => b.toFixed(1)), `makes ${beta.toFixed(1)}`, pct(capmRate(beta), 1)], full: [...clean.map((b) => b.toFixed(2)), `is ${mid.toFixed(2)}`, beta.toFixed(2), pct(capmRate(beta), 1)], trap: [raw.toFixed(2)] }, ['40%', '25%', '4%', '5%', '1.04', '1.15', '20%', '1.20', '0.75', '0.2']);
});

it('dcf.capm-05: a short rate on long cash flows', () => {
  const [bill, bond] = [0.02, 0.04].map((rf) => capmRate(1, rf)), [high, low] = [bill, bond].map((r) => forever(20, r, 0.03));
  expect(high / low).toBeCloseTo(1.5, 6);
  proves('dcf.capm-05', { full: [pct(bill, 0), pct(bond, 0), $(high), $(low, 0), 'half as much again'] }, ['5%', '$20m', '3%', '2%', '4%', '2026']);
});

it('dcf.capm-06: the premium', () => {
  proves('dcf.capm-06', { short: [`adds ${(1.2 * 1).toFixed(1)} points`], full: [`is ${pct(0.09 - RF, 0)}`], trap: [`is ${pct(0.09 - RF, 0)}`] }, ['5%', '4.5%', '6%', '1.2', '4%', '7%', '9%']);
});

it('dcf.capm-07: two points for being small', () => {
  const [plain, small, three] = [0.1, 0.12, 0.13].map((r) => forever(10, r, 0.03));
  proves('dcf.capm-07', { short: [`about ${pct(1 - small / plain, 0)} off`], full: [$(plain, 0), $(small, 0)], trap: [`about ${pct(1 - three / plain, 0)} off`] }, ['$150m', '3%', '10%', '12%', '$10m', '$5bn', '1980']);
});

it('dcf.capm-08: equity is not free', () => {
  proves('dcf.capm-08', { short: [`about $${(50 * 1.1).toFixed(0)} in a year`], full: [`is worth ${$(forever(4, 0.1))}`, `into ${$(forever(4, 0.1))}`] }, ['$50', '10%', '4%', '$100m', '$4m']);
});

// ---------------------------------------------------------------- WACC

/** `debt` is debt over debt plus equity, `kd` is after tax. */
const waccOf = (debt: number, ke: number, kd: number): number => (1 - debt) * ke + debt * kd;
const fixed = (v: number, d = 1): string => `${(v * 100).toFixed(d)}%`;

it('dcf.wacc-01: the weighted average', () => {
  const kd = 0.08 * (1 - T), rate = waccOf(0.2, 0.11, kd), equity = 400 * 0.11, debt = 100 * kd;
  expect((equity + debt) / 500).toBeCloseTo(rate, 9);
  proves('dcf.wacc-01', { short: [`costs ${pct(kd, 0)}`, pct(0.8 * 0.11), pct(0.2 * kd), `WACC is ${pct(rate, 0)}`], full: [$(equity), $(100 * 0.08), $(8 * T), $(debt), $(equity + debt), pct(rate, 0)], trap: [pct(waccOf(0.2, 0.11, 0.08))] }, ['80%', '20%', '11%', '8%', '25%', '$500m', '$400m', '$100m']);
});

it('dcf.wacc-02: weights at book and at market', () => {
  const book = waccOf(0.5, 0.11, 0.06), market = waccOf(200 / 800, 0.11, 0.06), [high, right] = [book, market].map((r) => forever(54, r, 0.03));
  expect(right).toBeCloseTo(600 + 200, 9);
  proves('dcf.wacc-02', { short: [pct(book, 2), pct(market, 2)], full: [pct(200 / 800, 0), pct(600 / 800, 0), pct(book, 2), pct(market, 2), $(high, 0), $(right), `${pct(high / right - 1, 0)} too high`] }, ['$200m', '$600m', '11%', '6%', '$54m', '3%', '50%', '70']);
});

it('dcf.wacc-03: the same $8m as interest and as dividends', () => {
  const lender = { taxable: 50 - 8, tax: (50 - 8) * T }, holder = { taxable: 50, tax: 50 * T }, left = [lender.taxable - lender.tax, holder.taxable - holder.tax - 8], f = (v: number) => v.toFixed(1);
  proves('dcf.wacc-03', {
    short: [$(8 * T), $(8 - 8 * T), pct(0.08 * (1 - T), 0)], full: [f(lender.taxable), `(${f(lender.tax)})`, `(${f(holder.tax)})`, ...left.map(f), `${$(left[0] - left[1])} more`], points: [pct(0.08 * (1 - T), 0)], options: [$(8 * T)],
  }, ['$8m', '25%', '8%', '11%', '50.0', '8.0', '0.0', '30%']);
  expect(left[0] - left[1]).toBeCloseTo(holder.tax - lender.tax, 9);
});

it('dcf.wacc-04: who takes the loss', () => {
  proves('dcf.wacc-04', { short: [pct(0.08 * (1 - T), 0)], full: [$(100 - 60), `${((50 / 60) * 100).toFixed(0)} cents`], follow: [`about ${pct(0.9 * 1.2 + 0.1 * 0.5 - 1, 0)}`] }, ['11%', '14%', '8%', '$100m', '$60m', '$50m', '$20m', '20%']);
});

it('dcf.wacc-05: more and more debt', () => {
  const rows = [[0, 0], [0.2, 0.056], [0.4, 0.068], [0.6, 0.104]].map(([d, rate]) => { const kd = rate * (1 - T), ke = capmRate(lever(1, d / (1 - d))); return { d, kd, ke, w: waccOf(d, ke, kd) }; });
  rows.slice(1).forEach((x) => expect(x.ke).toBeGreaterThan(x.kd / (1 - T)));
  expect(partOf(all.find((q) => q.id === 'dcf.wacc-05')!, 'full')).toMatch(new RegExp(rows.map((x) => `${pct(x.d, 0)}[^\\n]*${x.d ? fixed(x.kd) : 'n/a'}[^\\n]*${fixed(x.ke)}[^\\n]*${fixed(x.w)}`).join('\\n')));
  proves('dcf.wacc-05', { short: [`from ${fixed(rows[0].w)}`, `to ${fixed(rows[1].w)} at 20%`, `to ${fixed(rows[3].w)} at 60%`], full: rows.flatMap((x) => [x.kd ? fixed(x.kd) : 'n/a', fixed(x.ke), fixed(x.w)]) }, ['20%', '40%', '60%', '0%', '25%']);
});

it('dcf.wacc-06: coupon against yield', () => {
  const price = sum(range(5).map((i) => pv(5, 0.08, i + 1))) + pv(100, 0.08, 5);
  proves('dcf.wacc-06', { short: [`about ${price.toFixed(0)} cents`, `from ${price.toFixed(0)} back`, pct(0.08 * (1 - T), 0)], full: [pct(0.08 * (1 - T), 0)], points: [pct(0.08 * (1 - T), 0)], follow: [`${price.toFixed(0)} cents`], options: [pct(0.08 * (1 - T), 0), pct(0.05 * (1 - T), 2), pct((0.05 + 0.08) / 2), pct(0.08 - 0.05, 0)] }, ['8%', '5%', '100', '25%', '4%', '7%']);
});

it('dcf.wacc-07: the wrong company’s rate', () => {
  const [theirs, ours] = [0.1, 0.07].map((r) => forever(30, r, 0.02));
  proves('dcf.wacc-07', { short: [$(theirs), $(ours), $(ours - theirs)], full: [$(theirs), $(ours)] }, ['7%', '10%', '$30m', '2%', '5%', '6%']);
});

it('dcf.wacc-08: going round until it settles', () => {
  const rounds: { going: number; w: number; value: number; out: number }[] = [];
  for (let going = 200, i = 0; i < 40; i++) { const w = waccOf(100 / (100 + going), 0.11, 0.06), value = forever(35, w, 0.03); rounds.push({ going, w, value, out: value - 100 }); going = value - 100; }
  const end = rounds.at(-1)!, peers = [0.15, 0.2, 0.25, 0.3, 0.6];
  expect(end.out).toBeCloseTo(400, 6);
  expect(end.w).toBeCloseTo(0.1, 9);
  proves('dcf.wacc-08', { short: [`is ${pct(middle(peers), 0)}`, `${pct(1 - middle(peers), 0)} equity`], full: [...rounds.slice(0, 3).flatMap((x) => [$(x.going, 0), fixed(x.w), $(x.value, 0), $(x.out, 0)]), `${$(end.out, 0)} of equity`, `of ${pct(end.w, 0)}`], follow: [`is ${pct(sum(peers) / 5, 0)}`] }, ['15%', '20%', '30%', '60%', '$35m', '3%', '$100m', '11%', '6%']);
});

it('dcf.wacc-09: is the answer believable', () => {
  proves('dcf.wacc-09', { full: [`a ${pct(capmRate(0.2), 0)} cost of equity`] }, ['6%', '12%', '11%', '0.2', '4%', '8%', '10%', '30%']);
});

it('dcf.wacc-10: one point on Treasuries', () => {
  const up = waccOf(0.2, 0.01, 0.01 * (1 - T)), [before, after] = [0.1, 0.1 + up].map((r) => forever(35, r, 0.03)), gap = (0.07 + up) / 0.07;
  proves('dcf.wacc-10', { short: [(1 - T).toFixed(2), (up * 100).toFixed(2), pct(0.1 + up, 2), $(before), `about ${$(after, 0)}`, `${pct(1 - after / before, 0)} less`], full: ['0.75', '1.00', '0.95', '7.95', `${pct(gap - 1, 0)} bigger`, `${pct(1 - 1 / gap, 0)} smaller`], options: ['0.75'] }, ['80%', '20%', '$35m', '3%', '10%', '1.4', '5%']);
});

// ---------------------------------------------------------------- terminal value

/** Value at the end of the last forecast year, from that year's cash flow. */
const terminal = (last: number, r: number, g: number): number => (last * (1 + g)) / (r - g);
const x = (v: number, d?: number): string => say(v, 'x', d);
const row = (...cells: string[]): RegExp => new RegExp(cells.map((c) => c.replace(/[$.()%]/g, '\\$&')).join('[ \\t|]+'));
const fullOf = (id: string): string => partOf(all.find((q) => q.id === id)!, 'full');

it('dcf.tv-01: two ways to a terminal value', () => {
  const grow = terminal(35, 0.1, 0.03), multiple = 8 * 65, now = [grow, multiple].map((v) => pv(v, 0.1, 5));
  now.forEach((v) => expect(Math.round(v / 10) * 10).toBe(320));
  expect(pv(1, 0.1, 50)).toBeLessThan(0.01);
  proves('dcf.tv-01', { short: [$(grow), $(multiple), 'about $320m'], full: [grow, $(multiple), 320, '1.10'], trap: [$(grow), '$320m'] }, ['$35m', '35', '3%', '10%', '$65m', '1', '23', '1.10^5']);
});

it('dcf.tv-02: one point of growth', () => {
  const up = terminal(35, 0.1, 0.03) / terminal(35, 0.1, 0.02) - 1;
  proves('dcf.tv-02', { short: [`adds ${pct(up, 0)}`] }, ['10%', '2%', '3%', '6%', '14']);
});

it('dcf.tv-03: why 5% cannot last', () => {
  const at = (g: number): number => terminal(35, 0.1, g), share = (years: number): number => (1.05 / 1.04) ** years;
  expect(at(0.05) / at(0.03) - 1).toBeGreaterThan(0.4);
  expect(at(0.05) / at(0.03) - 1).toBeLessThan(0.45);
  expect(share(500) * 0.01).toBeGreaterThan(1);
  for (const g of [0.02, 0.03, 0.04, 0.05]) expect(fullOf('dcf.tv-03')).toMatch(row(pct(g, 0), $(at(g), 0)));
  proves('dcf.tv-03', { short: [$(at(0.03), 0), $(at(0.05), 0), 'over 40%'], full: [$(at(0.02), 0), $(at(0.03), 0), $(at(0.04), 0), $(at(0.05), 0), `${share(100).toFixed(1)} times`, `${share(500).toFixed(0)} times`, `divide by ${pct(0.1 - 0.05, 0)}`, `divide by ${pct(0.1 - 0.02, 0)}`] }, ['5%', '4%', '2%', '3%', '$35m', '10%', '1%', '15%', '12%', '100', '500']);
});

it('dcf.tv-04: the share depends on where the forecast stops', () => {
  const total = forever(35, 0.1, 0.03), late = (years: number, g = 0.03): number => pv(forever(35 * (1 + g) ** years, 0.1, g), 0.1, years);
  for (const years of [5, 10]) {
    const early = sum(range(years).map((i) => pv(35 * 1.03 ** i, 0.1, i + 1)));
    expect(early + late(years)).toBeCloseTo(total, 9);
    expect(fullOf('dcf.tv-04')).toMatch(row(`${years} years`, $(early, 0), $(late(years), 0), $(total), pct(late(years) / total, 0)));
  }
  const slow = forever(35, 0.1, 0.01);
  proves('dcf.tv-04', { ask: [pct(late(5) / total, 0)], short: [pct(late(5) / total, 0), pct(late(10) / total, 0)], full: [$(total - late(5), 0), $(late(5), 0), $(total - late(10), 0), $(late(10), 0), $(total), pct(late(5) / total, 0), pct(late(10) / total, 0)], trap: [`falls to ${pct(late(5, 0.01) / slow, 0)}`, $(total), $(slow, 0)] }, ['3%', '10%', '$35m', '1%', '85%', '15']);
});

it('dcf.tv-05: the growth inside a multiple', () => {
  const implied = (value: number, fcf = 50, r = 0.1): number => (value * r - fcf) / (value + fcf), g = implied(1000), fair = terminal(50, 0.1, 0.03) / 100;
  expect(terminal(50, 0.1, g)).toBeCloseTo(1000, 6);
  for (const m of [7, 8, 9, 10]) expect(fullOf('dcf.tv-05')).toMatch(row(x(m), pct(implied(m * 100))));
  const mid = implied(1000 / 1.1 ** 0.5);
  expect(terminal(50, 0.1, mid) * 1.1 ** 0.5).toBeCloseTo(1000, 6);
  proves('dcf.tv-05', { short: ['about 5%', `is ${pct(g)}`, x(fair)], full: [7, 8, 9, 10].flatMap((m) => [x(m), pct(implied(m * 100))]), points: [pct(g)], follow: [pct(mid)], options: [fair.toFixed(1)] }, ['$100m', '$50m', '10x', '10%', '$1bn', '5%', '3%', '100', '50', '1,000', '0.5%']);
});

it('dcf.tv-06: a cut that is not real', () => {
  // Spending grows 3% a year and each year's spending is written off evenly over ten years, starting half way through the first year.
  const spend = (year: number): number => 1.03 ** year, written = (year: number): number => sum(range(11).map((i) => spend(year - i) * (i === 0 || i === 10 ? 0.05 : 0.1)));
  const above = spend(50) / written(50) - 1, need = 40 * 1.15, short = need - 30;
  expect(above).toBeGreaterThan(0.13);
  expect(above).toBeLessThan(0.17);
  proves('dcf.tv-06', { short: [$(need), $(short), `about ${$((short * 1.03) / 0.07, 0)}`], follow: ['about 15% above'] }, ['$40m', '$30m', '10%', '3%', '12%']);
});

it('dcf.tv-07: five years, not six', () => {
  const six = 35 * 1.03, value = six / 0.07, interest = value * 0.1, end = value + interest - six;
  expect(end / value).toBeCloseTo(1.03, 9);
  const [five, late] = [5, 6].map((n) => pv(value, 0.1, n)), early = 35 / 0.07;
  proves('dcf.tv-07', { short: [$(six, 2), $(value), $(five, 0), $(late, 0), `${pct(1 - late / five, 0)} too low`], full: [value.toFixed(2), interest.toFixed(2), `(${six.toFixed(2)})`, end.toFixed(2), $(value), $(forever(10, 0.1))], points: [pct(1 - late / five, 0)], follow: [$(early), `about ${pct(1 - early / value, 0)} too low`] }, ['$35m', '3%', '10%', '$10m', '7%']);
});

it('dcf.tv-08: growth has to be paid for', () => {
  const grow = (g: number, back: number) => { const put = (50 * g) / back; return { put, left: 50 - put, value: forever(50 - put, 0.1, g) }; };
  const [two, three] = [0.02, 0.03].map((g) => grow(g, 0.125)), free = forever(two.left, 0.1, 0.03), [weak2, weak3] = [0.02, 0.03].map((g) => grow(g, 0.08));
  for (const g of [0.02, 0.03]) { expect(grow(g, 0.1).value).toBeCloseTo(500, 9); const y = grow(g, 0.125); expect(fullOf('dcf.tv-08')).toMatch(row(pct(g, 0), $(y.put), $(y.left), $(y.value, 0))); }
  proves('dcf.tv-08', {
    short: [$(two.put), $(two.left), $(three.put), $(three.left), $(two.value), $(three.value, 0), $(free)], full: [pct(three.put / 50, 0), `rises ${pct(three.value / two.value - 1, 0)}`, `rises ${pct(free / two.value - 1, 0)}`, '$500m'], follow: [$(weak2.value, 0), $(weak3.value, 0)],
  }, ['2%', '3%', '$50m', '12.5%', '10%', '8%']);
});

// ---------------------------------------------------------------- discounting

it('dcf.discount-01: $100 now or $120 later', () => {
  const at = (r: number): number => pv(120, r, 2), equal = 1.2 ** 0.5 - 1;
  for (const [r, name] of [[0.08, '8%'], [0.095, '9.5%'], [0.1, '10%']] as const) expect(fullOf('dcf.discount-01')).toMatch(row(name, `$${at(r).toFixed(2)}`));
  proves('dcf.discount-01', {
    short: [`about $${at(0.1).toFixed(0)}`, `about $${at(0.08).toFixed(0)}`, `about ${pct(equal)} a year`], full: [`$${(100 * 1.1).toFixed(0)}`, `$${(100 * 1.21).toFixed(0)}`, at(0.1).toFixed(2), `$${at(0.1).toFixed(2)}`, `$${at(0.08).toFixed(2)}`, `$${at(0.095).toFixed(2)}`],
    points: [`$${at(0.1).toFixed(0)}`, pct(equal)], follow: [pct(120 / 100 - 1, 0), pct(equal)], options: [pct(equal), `$${(100 * 1.21).toFixed(0)}`, pct(0.21, 0)],
  }, ['$100', '$120', '120', '10%', '8%', '1.10', '1.10^2', '25%', '$20']);
});

it('dcf.discount-02: $10m a year forever', () => {
  const value = forever(10, 0.08), thirty = sum(range(30).map((i) => pv(10, 0.08, i + 1)));
  for (const [n, name] of [[1, '1 year'], [10, '10 years'], [30, '30 years'], [60, '60 years']] as const) expect(fullOf('dcf.discount-02')).toMatch(row(name, `$${pv(10, 0.08, n).toFixed(1)}m`));
  proves('dcf.discount-02', {
    short: [$(value), pct(0.08 - 0.03, 0), $(forever(10, 0.08, 0.03)), `about ${pct(Math.round((thirty / value) * 20) / 20, 0)}`], full: [String(value), $(forever(10, 0.08, 0.03)), ...[1, 10, 30, 60].map((n) => `$${pv(10, 0.08, n).toFixed(1)}m`)], points: [$(value)], trap: [pct(10 / 80)],
    follow: [$(value + 10), $(forever(10, 0.1))], options: [$(value), pct(10 / 80), pct(10 / 800, 2)],
  }, ['$10m', '8%', '3%', '5%', '30', '60', '$80m', '10%', '$800m']);
  expect(thirty / value).toBeCloseTo(0.9, 2);
});

it('dcf.discount-03: half a year closer', () => {
  const flows = [110, 121, 133.1], end = flows.map((f, i) => pv(f, 0.1, i + 1)), mid = flows.map((f, i) => pv(f, 0.1, i + 0.5)), lift = 1.1 ** 0.5 - 1, tenth = (v: number) => v.toFixed(1);
  mid.forEach((m, i) => expect(m / end[i] - 1).toBeCloseTo(lift, 9));
  expect(fullOf('dcf.discount-03')).toMatch(row('Free cash flow', ...flows.map(tenth)));
  expect(fullOf('dcf.discount-03')).toMatch(row('Worth today', ...end.map(tenth)));
  expect(fullOf('dcf.discount-03')).toMatch(row('Worth today', ...mid.map(tenth)));
  proves('dcf.discount-03', { short: [$(end[0]), `about ${$(mid[0], 0)}`, `about ${pct(lift, 0)} more`], full: [...flows.map(tenth), ...end.map(tenth), ...mid.map(tenth), pct(lift)], points: [pct(lift, 0)], follow: [`about ${pct(lift, 0)}`, `about ${pct(1.08 ** 0.5 - 1, 0)}`] }, ['$110m', '10%', '8%', '31', '0.5', '1.5', '2.5', '1.0', '2.0', '3.0']);
});

it('dcf.discount-04: five years or four and a half', () => {
  const full = pv(500, 0.1, 5), half = pv(500, 0.1, 4.5), lift = half / full - 1;
  proves('dcf.discount-04', { short: [$(full, 0), $(half, 0), `${pct(lift, 0)} apart`], full: [$(full, 0), $(half, 0)], trap: [pct(lift, 0)], follow: [`about ${pct(lift, 0)}`, `about ${pct(0.28 * lift)}`] }, ['$500m', '10%', '31', '5.0', '4.5', '28%']);
});

it('dcf.discount-05: NPV and IRR', () => {
  const npv = (put: number, back: number, r: number, years = 1): number => pv(back, r, years) - put, irr = (put: number, back: number, years = 1): number => (back / put) ** (1 / years) - 1;
  const [a, b] = [[10, 15], [100, 125]].map(([p, g]) => ({ irr: irr(p, g), npv: npv(p, g, 0.1) }));
  expect(a.irr / b.irr).toBeCloseTo(2, 9);
  proves('dcf.discount-05', { short: [pct(irr(100, 121, 2), 0), $(npv(100, 121, 0.08, 2))], full: [pct(a.irr, 0), $(a.npv), pct(b.irr, 0), $(b.npv), `${$(b.npv - a.npv)} better off`], trap: [pct(a.irr, 0), pct(b.irr, 0)] }, ['$100m', '$121m', '8%', '10%', '$10m', '$15m', '$125m']);
});

it('dcf.discount-06: what an extra point really does', () => {
  const cut = (years: number): number => 1 - (1.1 / 1.11) ** years;
  expect(cut(10)).toBeGreaterThan(0.085);
  proves('dcf.discount-06', { short: [`about ${pct(cut(1), 0)} off`, `almost ${pct(cut(10), 0)} off`], full: [50 - 0.3 * 10] }, ['4%', '8%', '10%', '11%', '$50m', '$10m', '30%', '50']);
});

it('dcf.discount-07: valued on June 30', () => {
  const flows = [80 / 2, 88, 88 * 1.1], now = flows.map((f, i) => pv(f, 0.1, i + 0.5));
  ['Rest of this year', 'Next year', 'The year after'].forEach((name, i) => expect(fullOf('dcf.discount-07')).toMatch(row(name, `$${flows[i].toFixed(1)}m`, (i + 0.5).toFixed(1), `$${now[i].toFixed(1)}m`)));
  proves('dcf.discount-07', { short: [$(flows[0]), $(now[0], 0), $(now[1], 0)], full: flows.map((f) => `$${f.toFixed(1)}m`).concat(now.map((v) => `$${v.toFixed(1)}m`)) }, ['30', '$80m', '10%', '$88m', '0.5', '1.5', '2.5', '4.5', '0.25']);
});

// ---------------------------------------------------------------- what moves the answer

it('dcf.sens-01: four changes', () => {
  const base = forever(35, 0.1, 0.03), rate = forever(35, 0.11, 0.03), capex = forever(35 - 7, 0.1, 0.03), sooner = base + pv(10, 0.1, 1), ebit = 35 / (1 - T);
  const tax = [0.1, waccOf(0.2, 0.11, 0.08 * 0.8)].map((r) => forever(ebit * 0.8, r, 0.03));
  tax.forEach((v) => expect(Math.round(v / 10) * 10).toBe(530));
  proves('dcf.sens-01', { short: [$(base), $(rate, 0), `costs ${$(base - capex)}`], full: [$(base), $(rate, 0), $(capex), $(sooner, 0), 'about $530m', $(forever(10, 0.1, 0.03), 0)] }, ['$35m', '3%', '10%', '11%', '$7m', '$10m', '25%', '20%', '$100m']);
});

it('dcf.sens-02: growth or WACC', () => {
  const worth = (o: { growth?: number; wacc?: number; start?: number; last?: number } = {}): number => {
    const { growth = 0.05, wacc: r = 0.1, start = 20, last = 0.03 } = o, flows = range(5).map((i) => start * (1 + growth) ** (i + 1));
    return sum(flows.map((f, i) => pv(f, r, i + 1))) + pv(terminal(flows[4], r, last), r, 5);
  };
  const base = worth(), gain = (v: number): string => pct(v / base - 1, 0), big = worth({ growth: 0.15 }), cheap = worth({ wacc: 0.09 }), sales = worth({ start: 22 }), small = worth({ growth: 0.055 }), one = worth({ growth: 0.06 }), always = worth({ last: 0.04 }), both = worth({ growth: 0.06, last: 0.04 });
  for (const [name, v] of [['Growth of 15% for five years', big], ['WACC of 9%', cheap], ['Sales 10% higher, same margins', sales], ['Growth of 5.5% for five years', small]] as const) expect(fullOf('dcf.sens-02')).toMatch(row(name, $(v, 0), gain(v)));
  expect((big / base - 1) / (cheap / base - 1)).toBeCloseTo(3, 0);
  proves('dcf.sens-02', { short: [$(base, 0), `about ${gain(big)}`, gain(cheap), gain(small), `about ${gain(sales)}`], full: [base, big, cheap, sales, small].map((v) => $(v, 0)), follow: [`about ${pct((1.06 / 1.05) ** 5 - 1, 0)} bigger`, `${gain(one)} more`, gain(cheap), `${gain(always)} against ${gain(cheap)}`, `about even: ${gain(both)} against ${gain(cheap)}`] }, ['10%', '1%', '15%', '5%', '5.5%', '$20m', '3%', '9%']);
});

it('dcf.sens-03: the table', () => {
  const at = (w: number, g: number): number => forever(35, w, g), rates = [0.095, 0.1, 0.105], growth = [0.025, 0.03, 0.035];
  for (const w of rates) expect(fullOf('dcf.sens-03')).toMatch(row(fixed(w), ...growth.map((g) => $(at(w, g), 0))));
  const base = at(0.1, 0.03), low = at(0.105, 0.03), high = at(0.095, 0.03);
  proves('dcf.sens-03', {
    short: [$(base), $(high, 0), $(low, 0)], full: rates.flatMap((w) => growth.map((g) => $(at(w, g), 0))).concat([`from ${$(at(0.105, 0.025), 0)} to ${$(at(0.095, 0.035), 0)}`]), trap: [$(at(0.08, 0.03)), $(at(0.12, 0.03), 0)], follow: [`adds ${$(high - base, 0)}`, `off ${$(base - low, 0)}`],
  }, ['10%', '3%', '9.5%', '10.5%', '10.0%', '2.5%', '3.0%', '3.5%', '$35m', '8%', '12%', '6.5', '7.5']);
});

it('dcf.sens-04: more depreciation', () => {
  const year = (da: number) => { const ebit = 100 - da, tax = ebit * T; return { ebit, tax, fcf: freeCash({ ebitda: 100, da, capex: 20 }) }; }, [before, after] = [20, 30].map(year), f = (v: number) => v.toFixed(1), more = after.fcf - before.fcf;
  expect(fullOf('dcf.sens-04')).toMatch(row('EBIT', f(before.ebit), f(after.ebit)));
  expect(fullOf('dcf.sens-04')).toMatch(row('Tax at 25%', `(${f(before.tax)})`, `(${f(after.tax)})`));
  expect(fullOf('dcf.sens-04')).toMatch(row('Free cash flow', f(before.fcf), f(after.fcf)));
  proves('dcf.sens-04', { short: [$(before.tax - after.tax), $(more), `about ${$(sum(range(5).map((i) => pv(more, 0.1, i + 1))))}`], full: [before.ebit, after.ebit, before.tax, after.tax, before.fcf, after.fcf].map(f), points: [$(more)], options: [$(more)] }, ['$10m', '25%', '10%', '100.0', '20.0', '30.0']);
});

it('dcf.sens-05: once or every year', () => {
  const once = pv(50, 0.1, 1), always = forever(50, 0.1), slip = pv(terminal(50, 0.1, 0.03), 0.1, 5);
  expect(always / once).toBeCloseTo(11, 0);
  expect(slip).toBeGreaterThan(450);
  expect(slip).toBeLessThan(460);
  proves('dcf.sens-05', { short: [$(once, 0), $(always), 'eleven times'], full: [$(once, 0), $(forever(5, 0.1)), $(always)], trap: ['over $450m'], follow: [$(365 / 365), $((10 * 365) / 365), $(50 * T), $(50 * (1 - T))], options: [$(once, 0), $(always), $(50 * (1 - T))] }, ['$50m', '10%', '$300', '$5m', '3%', '$365m', '25%']);
});

it('dcf.sens-06: turning the DCF around', () => {
  const ev = forever(35, 0.1, 0.03), market = 15 * 10 + 200, growth = 0.1 - 35 / market, each = (v: number): string => `$${(v / 10).toFixed(0)}`;
  expect(growth).toBeCloseTo(0, 9);
  proves('dcf.sens-06', { ask: [`${each(ev - 200)} a share`], short: [$(market), 'no growth at all'], full: [$(ev), $(ev - 200), each(ev - 200), each(ev), $(15 * 10), $(market), pct(35 / market, 0)] }, ['$30', '$15', '10m', '$200m', '$35m', '3%', '10%', '$15.10']);
});

it('dcf.sens-07: a lower tax rate', () => {
  const at = (t: number) => { const kd = 0.08 * (1 - t), w = waccOf(0.2, 0.11, kd); return { kd, w, after: 100 * (1 - t), value: forever(100 * (1 - t), w, 0.03) }; }, [old, now] = [0.25, 0.2].map(at), bn = (v: number): string => `$${(v / 1000).toFixed(2)}bn`, slip = forever(80, old.w, 0.03);
  expect(now.after / old.after - 1).toBeLessThan(0.07);
  proves('dcf.sens-07', { short: [$(old.after), $(now.after), 'almost 7%', pct(now.w, 2), bn(old.value), bn(now.value), `${pct(now.value / old.value - 1)} more`], full: [$(old.after), $(now.after), fixed(old.kd), fixed(now.kd), fixed(old.w, 2), fixed(now.w, 2), bn(old.value), bn(now.value), $(100 * 0.25), $(100 * 0.2)], trap: [pct(slip / old.value - 1), pct(now.value / old.value - 1)] }, ['25%', '20%', '$100m', '10%', '3%', '8%', '11%', '20', '25']);
});

it('dcf.sens-08: near cash and far cash', () => {
  const cut = (years: number): number => 1 - (1.1 / 1.11) ** years, later = 100 * 1.1 ** 10 * 0.1, at = (r: number): [number, number] => [forever(10, r), pv(forever(later, r), r, 10)];
  expect(at(0.1)[1]).toBeCloseTo(100, 9);
  for (const r of [0.1, 0.11]) expect(fullOf('dcf.sens-08')).toMatch(row(pct(r, 0), ...at(r).map((v) => $(v, 0))));
  expect((100 - at(0.11)[1]) / (100 - at(0.11)[0])).toBeGreaterThan(1.8);
  proves('dcf.sens-08', { short: [`about ${pct(cut(2), 0)} of its value`, `about ${pct(cut(12), 0)}`], full: [$(later), $(at(0.11)[0], 0), $(at(0.11)[1], 0)] }, ['10%', '11%', '$100m', '$10m', '8%']);
});

// ---------------------------------------------------------------- cash for shareholders

it('dcf.levered-01: cash after lenders', () => {
  proves('dcf.levered-01', { short: [`is ${$(100 - 15 - 25)}`] }, ['$100m', '$15m', '$25m']);
});

it('dcf.levered-02: two routes to one answer', () => {
  const interest = 250 * 0.08, before = 100 * (1 - T), after = (100 - interest) * (1 - T), equity = forever(after, 0.12), total = equity + 250, w = waccOf(250 / total, 0.12, 0.08 * (1 - T));
  expect(250 / total).toBeCloseTo(1 / 3, 9);
  expect(forever(before, w)).toBeCloseTo(total, 9);
  proves('dcf.levered-02', { short: [$(before), pct(w, 0), $(total), $(equity), $(after)], full: [`(${interest})`, `(${100 * T})`, before, after, pct(w, 0), total, equity, $(total), pct((2 / 3) * 0.12, 0), pct((1 / 3) * 0.06, 0)] }, ['$100m', '$250m', '8%', '12%', '100', '250', '25%', '6%', '15%']);
});

it('dcf.levered-03: a bank', () => {
  const value = forever(100 - 40, 0.1, 0.04);
  expect(value).toBeCloseTo(1000, 9);
  proves('dcf.levered-03', { short: [$(100 - 40), '$1bn'], full: ['1000'], follow: [`${(value / 100).toFixed(0)} times earnings`, $(forever(50, 0.1, 0.04), 0)] }, ['$100m', '$40m', '10%', '4%', '100', '40', '$50m']);
});

it('dcf.levered-04: two mistakes', () => {
  const wrong = forever(60, 0.1), right = forever(60, 0.12);
  expect(forever(60 + 15, 0.1) - 250).toBeCloseTo(right, 9);
  expect(Math.abs(right - 250 - right)).toBeGreaterThan(Math.abs(wrong - 250 - right));
  proves('dcf.levered-04', { short: [$(wrong - 250), $(right)], full: [$(wrong), $(right), $(wrong - 250), $(75), $(forever(75, 0.1))], trap: [$(right - 250)] }, ['$60m', '10%', '$250m', '12%', '$15m']);
});

it('dcf.levered-05: the business, then the debt', () => {
  const alone = forever(60, 0.12), interest = 200 * 0.08, saved = interest * T, shield = forever(saved, 0.08);
  proves('dcf.levered-05', { short: [$(alone), $(interest), $(saved), $(shield), $(alone + shield)], full: [String(alone), $(interest), $(saved), String(shield), $(alone + shield)] }, ['$60m', '60', '12%', '$200m', '8%', '60%', '30%']);
});

// ---------------------------------------------------------------- the engines say the same

it('gets the same whole valuations from the DCF engine', () => {
  const whole = valueDcf({ forecast: range(5).map((i) => 22 * 1.1 ** i), rate: 0.1, terminal: { growth: 0.02 }, claims: { debt: 55 }, stack: { basicShares: 10 } });
  says(all, 'dcf.fcf-01', { short: [$(whole.forecastPresent), $(whole.terminalPresent), $(whole.ev), $(whole.equity), `$${whole.price!.toFixed(0)} a share`], follow: [pct(whole.terminalShare!, 0)] });
  const [year] = project({ revenue: 400, years: 1, growth: [0.25], ebitdaMargin: [120 / 500], da: [20 / 500], capex: [30 / 500], workingCapital: [0.05], tax: T });
  says(all, 'dcf.fcf-02', { short: [$(year.ebitda), $(year.ebit), $(year.ebit - year.taxes), $(year.flow)] });
  const growth = range(10).map((i) => 0.2 - (0.17 / 9) * i), flows = growth.map((_, i) => 10 * growth.slice(0, i + 1).reduce((v, g) => v * (1 + g), 1));
  says(all, 'dcf.fcf-08', { full: [10, 5].map((n) => $(valueDcf({ forecast: flows.slice(0, n), rate: 0.1, terminal: { growth: 0.03 } }).ev, 0)) });

  const both = valueDcf({ forecast: [0, 0, 0, 0, 35], rate: 0.1, terminal: { growth: 0.03, multiple: 8, metric: 65 } });
  says(all, 'dcf.tv-01', { short: [$(both.byGrowth!.value), $(both.byMultiple!.value), `about ${$(both.byGrowth!.present, 0)}`] });
  for (const n of [5, 10]) {
    const v = valueDcf({ forecast: range(n).map((i) => 35 * 1.03 ** i), rate: 0.1, terminal: { growth: 0.03 } });
    says(all, 'dcf.tv-04', { full: [$(v.forecastPresent, 0), $(v.terminalPresent, 0), $(v.ev), pct(v.terminalShare!, 0)] });
  }
  const hidden = (o: Partial<DcfInput>) => valueDcf({ forecast: [50], rate: 0.1, terminal: { multiple: 10, metric: 100 }, ...o });
  says(all, 'dcf.tv-05', { short: [pct(hidden({}).byMultiple!.growth!), x(hidden({ terminal: { growth: 0.03, metric: 100 } }).byGrowth!.multiple!)], follow: [pct(hidden({ mid: true }).byMultiple!.growth!)] });
});

it('counts the years as the DCF engine does', () => {
  const input: DcfInput = { forecast: [110, 121, 133.1, 146.41, 161.051], rate: 0.1, terminal: { growth: 0.03, multiple: 8, metric: 200 } }, end = valueDcf(input), mid = valueDcf({ ...input, mid: true });
  expect([end.byGrowth!.t, end.byMultiple!.t, mid.byGrowth!.t, mid.byMultiple!.t]).toEqual([5, 5, 4.5, 5]);
  says(all, 'dcf.discount-03', { full: mid.years.slice(0, 3).flatMap((y) => [y.present.toFixed(1), y.t.toFixed(1)]) });
  says(all, 'dcf.discount-04', { short: [$(500 * mid.byMultiple!.factor, 0), $(500 * mid.byGrowth!.factor, 0)] });
  const june: DcfInput = { forecast: [80, 88, 96.8], rate: 0.1, stub: 0.5, terminal: { growth: 0.03 } }, m = (v: number): string => `$${v.toFixed(1)}m`;
  valueDcf(june).years.forEach((y, i) => expect(fullOf('dcf.discount-07')).toMatch(row(['Rest of this year', 'Next year', 'The year after'][i], m(y.counted), y.t.toFixed(1), m(y.present))));
  expect(valueDcf({ ...june, mid: true }).years.map((y) => y.t)).toEqual([0.25, 1, 2]);
});

it('gets the same rates from the WACC engine', () => {
  const market = { riskFree: 0.04, premium: 0.05 }, owes = (debt: number) => ({ debt, equity: 1, tax: T });
  says(all, 'dcf.capm-01', { short: [`about ${pct(costOfEquity({ ...market, beta: 1.2 }), 0)}`] });
  says(all, 'dcf.capm-03', { short: [`down to ${strip(1.3, owes(0.4)).toFixed(1)}`, `get ${relever(1, owes(0.2)).toFixed(2)}`] });
  const peers = peerBeta([{ name: 'A', beta: 1.04, ...owes(0.4) }, { name: 'B', beta: 1.15, ...owes(0.2) }, { name: 'C', beta: 1.2, ...owes(0) }], owes(0.4));
  says(all, 'dcf.capm-04', { short: [peers.median.toFixed(1), peers.beta.toFixed(1), pct(costOfEquity({ ...market, beta: peers.beta }))], full: peers.peers.map((p) => p.unlevered.toFixed(2)) });
  const rate = (debt: number, equity: number, tax = T, up = 0): number => weighted({ debt, equity, costOfEquity: 0.11 + up, costOfDebt: 0.08 + up, tax }).value;
  says(all, 'dcf.wacc-01', { short: [`WACC is ${pct(rate(100, 400), 0)}`] });
  says(all, 'dcf.wacc-02', { short: [pct(rate(200, 200)), pct(rate(200, 600), 2)], full: [rate(200, 200), rate(200, 600)].map((r) => $(perpetuity(54, r, { growth: 0.03 }), 0)) });
  for (const [share, afterTax] of [[0.2, 0.042], [0.4, 0.051], [0.6, 0.078]]) {
    const mix = { debt: share, equity: 1 - share, tax: T }, own = costOfEquity({ ...market, beta: relever(1, mix) });
    expect(fullOf('dcf.wacc-05')).toMatch(row(pct(share, 0), pct(afterTax), pct(own), pct(weighted({ ...mix, costOfEquity: own, costOfDebt: afterTax / (1 - T) }).value)));
  }
  says(all, 'dcf.wacc-10', { short: [((rate(20, 80, T, 0.01) - rate(20, 80)) * 100).toFixed(2)] });
  says(all, 'dcf.sens-07', { short: [pct(rate(20, 80, 0.2), 2)], full: [[T, 75], [0.2, 80]].map(([t, kept]) => `$${(perpetuity(kept, rate(20, 80, t), { growth: 0.03 }) / 1000).toFixed(2)}bn`) });
});

it('gets the same answers for single sums, tables and the levered routes', () => {
  says(all, 'dcf.discount-02', { short: [$(perpetuity(10, 0.08)), $(perpetuity(10, 0.08, { growth: 0.03 })), `about ${pct(annuity(10, 0.08, 30) / 125, 0)}`], follow: [$(perpetuity(10, 0.08, { due: true }))] });
  says(all, 'dcf.discount-05', { short: [pct(irrOf([-100, 0, 121])!, 0), $(npvOf(0.08, [-100, 0, 121]))], full: [[-10, 15], [-100, 125]].flatMap((f) => [pct(irrOf(f)!, 0), $(npvOf(0.1, f))]) });
  sensitivity({ forecast: [35], rate: 0.1, terminal: { growth: 0.03 } }, 'rate', [0.095, 0.1, 0.105], 'terminalGrowth', [0.025, 0.03, 0.035]).values
    .forEach((r, i) => expect(fullOf('dcf.sens-03')).toMatch(row(['9.5%', '10.0%', '10.5%'][i], ...r.map((v) => $(v!, 0)))));
  const direct = leveredDcf({ forecast: [75], debt: [250], interestRate: 0.08, growth: 0, tax: T, costOfEquity: 0.12 }).equity;
  says(all, 'dcf.levered-02', { short: [`also ${$(direct)}`] });
  expect(valueDcf({ forecast: [75], rate: 0.1, terminal: { growth: 0 }, claims: { debt: 250 } }).equity).toBeCloseTo(direct, 6);
  const parts = apv({ forecast: [60], unleveredCost: 0.12, debt: [200], interestRate: 0.08, growth: 0, tax: T });
  says(all, 'dcf.levered-05', { short: [$(parts.unlevered.ev), $(parts.shieldValue), $(parts.ev)] });
});

// ---------------------------------------------------------------- nothing left out

it('has a sum behind every question', () => {
  expect(all.map((q) => q.id).filter((id) => !proved.has(id))).toEqual([]);
});
