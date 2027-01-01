/**
 * The figures in the oil and gas answers. Each one is worked out here from the inputs in the question, and then looked for in the text.
 * `figures` also fails on a figure that is in the text and was neither given nor worked out, so a slip in a number cannot hide.
 */
import { describe, expect, it } from 'vitest';
import { questions as basics } from '~/content/questions/energy/basics';
import { questions as decline } from '~/content/questions/energy/decline';
import { questions as finance } from '~/content/questions/energy/finance';
import { questions as metrics } from '~/content/questions/energy/metrics';
import { questions as midstream } from '~/content/questions/energy/midstream';
import { questions as nav } from '~/content/questions/energy/nav';
import { questions as power } from '~/content/questions/energy/power';
import { questions as price } from '~/content/questions/energy/price';
import { questions as reserves } from '~/content/questions/energy/reserves';
import type { Question } from '~/core/exercise';
import { fmt, plain, say } from '~/core/fmt';
import { utilityYear } from '~/finance/sectors';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...basics, ...reserves, ...decline, ...nav, ...metrics, ...price, ...midstream, ...finance, ...power];

/** Millions in a sentence: "$12m", "$2.5m". */
const $ = (v: number, decimals?: number): string => say(v, 'usdm', decimals);
/** Millions in a table, always with the same decimals: "$12.0m", "($4.0m)". */
const cell = (v: number, decimals = 0): string => fmt(v, 'usdm', { decimals });
const bn = (v: number, decimals = 1): string => say(v / 1000, 'usdb', decimals);
/** Plain dollars: "$1,234". */
const usd = (v: number, decimals = 0): string => fmt(v, 'usd', { decimals });
const cents = (v: number): string => usd(v, 2);
const pct = (v: number, decimals = 0): string => say(v, 'pct', decimals);
const x = (v: number, decimals = 1): string => fmt(v, 'x', { decimals });
const num = (v: number, decimals = 0): string => plain(v, decimals);

const PARTS = ['ask', 'short', 'full', 'trap', 'points', 'follow', 'options'] as const;
type Want = Parameters<typeof says>[2];
/** Every figure in a text, written one way, so that "$1.2bn" and "$1,200m" are the same, and so are "10 million" and "10m". */
function read(s: string): string[] {
  const out: string[] = [];
  for (const m of s.replace(/^\d+\. /gm, '').matchAll(/(\$?)(\d[\d,]*(?:\.\d+)?)(%|bn\b|m\b| million\b| billion\b)?/g)) {
    const size = /b/.test(m[3] ?? '') ? 1e9 : /m/.test(m[3] ?? '') ? 1e6 : 1;
    out.push(`${m[1]}${+(+m[2].replace(/,/g, '') * size).toFixed(6)}${m[3] === '%' ? '%' : ''}`);
  }
  return out;
}
const checked = new Set<string>();
/** `given` lists the inputs and any figure that is a fact and not a sum. `want` is what this test worked out, by the part of the answer that has to say it. */
function figures(id: string, given: string, want: Want = {}): void {
  says(all, id, want);
  checked.add(id);
  const q = all.find((o) => o.id === id)!, known = new Set(read([given, ...Object.values(want).flat()].join(' ; ')));
  const stray = PARTS.flatMap((p) => read(partOf(q, p)).filter((t) => !known.has(t)).map((t) => `${p}: ${t}`));
  expect([...new Set(stray)], `${id} has figures that nobody worked out`).toEqual([]);
}
/** What a run of yearly amounts is worth today, the first one a year from now. */
const pv = (rate: number, cash: number[]): number => cash.reduce((s, c, i) => s + c / (1 + rate) ** (i + 1), 0);
const level = (each: number, years: number): number[] => Array.from({ length: years }, () => each);
/** Cash that starts at `first` and shrinks by the same share every year until nothing is left. */
const fading = (first: number, by: number, years = 400): number[] => Array.from({ length: years }, (_, i) => first * (1 - by) ** i);

const ROYALTY = 0.25, SEVERANCE = 0.05, TAX = 0.25;

describe('basics', () => {
  it('01: one barrel down the chain', () => {
    const well = 66, pipe = 4, fuel = 90, crude = well + pipe;
    figures('energy.basics-01', '$66 $4 $90', { full: [usd(crude), usd(fuel - crude)] });
  });
  it('02: the first month of a well', () => {
    const barrels = 24_000, sales = barrels * 70 / 1e6, royalty = sales * ROYALTY, tax = (sales - royalty) * SEVERANCE, running = barrels * 8 / 1e6;
    figures('energy.basics-02', '$9m 24,000 $70 5% $8', { full: [cell(sales, 2), cell(-royalty, 2), cell(-tax, 2), cell(-running, 2), cell(sales - royalty - tax - running, 2), $(sales - royalty - tax - running, 0)] });
    // "A year or two" to earn back $9m, if the well fades like the one in decline-01.
    const each = 70 * (1 - ROYALTY) * (1 - SEVERANCE) - 8, scale = barrels / (made(1 / 12)), years = [1, 2].map((t) => made(t) * scale * each / 1e6);
    expect(years[0]).toBeLessThan(9);
    expect(years[1]).toBeGreaterThan(9);
  });
  it('03: oil falls 20%', () => {
    const before = 70 - 28, after = 70 * 0.8 - 28;
    figures('energy.basics-03', '20% $70 $28', { full: [usd(70 * 0.8), usd(before), usd(after)] });
    expect(1 - after / before).toBeCloseTo(1 / 3, 10);
  });
  it('04: a boe of oil and a boe of gas', () => {
    const gas = 6 * 3, oily = 0.8 * 70 + 0.2 * gas, gassy = 0.2 * 70 + 0.8 * gas, year = (each: number) => each * 100_000 * 365 / 1e6;
    figures('energy.basics-04', '100,000 $70 $3 6 6,000 1 80%', {
      short: [usd(gas), usd(oily), usd(gassy)],
      full: [cents(0.8 * 70), cents(0.2 * 70), cents(0.2 * gas), cents(0.8 * gas), cents(oily), cents(gassy), bn(year(oily)), `$${num(year(gassy) / 1000, 1)}bn`],
    });
    expect(gas / 70, 'about a quarter of a barrel of oil').toBeCloseTo(0.25, 1);
    expect(oily / gassy, 'about twice as much').toBeCloseTo(2.1, 1);
  });
  it('05: working interest and net revenue interest', () => {
    const wi = 0.4, sales = 10, costs = 2, nri = wi * (1 - ROYALTY), partner = (1 - wi) * (1 - ROYALTY);
    figures('energy.basics-05', '100% 25% 40% $10m $2m 60% 1', {
      short: [pct(1 - ROYALTY), pct(nri)],
      full: [cell(sales * ROYALTY, 1), cell(sales * nri, 1), cell(costs * wi, 1), cell(sales * nri - costs * wi, 1), cell(sales * partner, 1), cell(costs * (1 - wi), 1), cell(sales * partner - costs * (1 - wi), 1), pct(nri)],
    });
    expect(ROYALTY + nri + partner).toBeCloseTo(1, 10);
  });
  it('06: a refinery on three barrels', () => {
    const gasoline = 42 * 2, diesel = 42 * 2.5, crude = 3 * 70, fuel = 2 * gasoline + diesel, margin = fuel - crude;
    figures('energy.basics-06', '$70 $2.00 $2.50 42 3 2 1 $8 200,000 $10', {
      short: [usd(gasoline), usd(diesel), usd(fuel), usd(crude), usd(margin), usd(margin / 3)],
      full: [usd(2 * gasoline), usd(diesel), usd(crude), usd(margin), usd(margin / 3), usd(margin / 3 - 8), $((margin / 3 - 8) * 0.2)],
      options: [usd(margin / 3), usd(margin), usd(gasoline - 70), usd(gasoline + diesel - 70)],
    });
  });
  it('07: rigs', () => {
    const before = 100 * (25_000 - 15_000), after = (100 - 40) * (20_000 - 15_000);
    figures('energy.basics-07', '100 $25,000 $15,000 40 $20,000', { short: ['$1m', usd(after), pct(1 - after / before)], full: ['60', '$10,000', '$5,000', cell(before / 1e6, 1), cell(after / 1e6, 1)] });
    expect(before).toBe(1e6);
  });
  it('08: what distance costs', () => figures('energy.basics-08', '$70 $7 $2', { full: [usd(70 - 7), usd(70 - 2)] }));
});

describe('reserves', () => {
  it('01: running totals', () => {
    const adds = [100, 50, 50];
    figures('energy.reserves-01', '90% 50% 10% 90 20 30 45 1 2 3', { full: adds.flatMap((a, i) => [`${a}m`, `${adds.slice(0, i + 1).reduce((s, v) => s + v, 0)}m`]) });
  });
  it('02: three wells', () => {
    const cash = 12, well = 9, later = (cash - well) / 1.1 ** 3;
    figures('energy.reserves-02', '10% $9m $0.5m $12m', { full: [cell(cash, 1), $(cash - 0.5), $(cash - well), cell(later, 1)], follow: [$(cash - well)] });
    expect(later / cash, 'about a fifth').toBeCloseTo(0.2, 1);
  });
  it('03: PV-10', () => {
    const cash = [550, 440, 330], today = cash.map((c, i) => c / 1.1 ** (i + 1));
    figures('energy.reserves-03', '10 10% 1 2 3 $80 $60', { full: [...cash.map((c, i) => `${i + 1} | ${cell(c)} | ${cell(today[i])}`), cell(cash.reduce((s, c) => s + c, 0)), cell(pv(0.1, cash))] });
    expect(1 - 60 / 80, 'down a quarter').toBe(0.25);
  });
  it('04: reserve life', () => {
    figures('energy.reserves-04', '400 million 40 million 400 40 320m 160m', { short: ['200 million'], full: [`${400 / 40} years`, `${320 / 40} years`, `${160 / 40} years`, `${num(100 / 1.1 ** 20)} cents`, '10%'] });
  });
  it('05: five years of drilling', () => {
    figures('energy.reserves-05', '300 40 25 30', { full: [40 * 5, 300 - 40 * 5, 25 * 5, 40 * 5 - 25 * 5] });
    expect(300 / 30, 'ten years against five').toBe(10);
  });
  it('06: a lower average price', () => {
    const end = 400 - 40 + 40 - 60;
    figures('energy.reserves-06', '400 million 40 60 $15,000 $50 $30', { ask: [pct(1 - end / 400)], short: [end, pct(1 - end / 400)], full: [15_000 / 50, 15_000 / 30] });
  });
  it('07: haircuts', () => {
    const worth = [600, 100, 500, 300], keep = [1, 0.8, 0.6, 0.2], pay = worth.map((w, i) => w * keep[i]), total = worth.reduce((s, v) => s + v, 0), bid = pay.reduce((s, v) => s + v, 0);
    figures('energy.reserves-07', '$600m $100m $500m $300m 10% 20% 80% 60%', { short: [bn(total), ...pay.map((p) => $(p)), bn(bid, 2)], full: [...keep.map((k) => pct(k)), ...pay.map((p) => cell(p)), cell(total), cell(bid)], options: ['$1.0bn', bn(total), $(600), $(total / 2)], points: ['$1bn'] });
  });
  it('08: replacing production', () => {
    figures('energy.reserves-08', '20 million 30 10 8 12 30m 10m 8m 12m $200m $30 $15 100% 1', { ask: [pct(30 / 20)], short: [usd(200 / 10)], full: [usd(200 / 10), 30 / 20, 15 / 20], points: [pct(10 / 20)], follow: [cents(30 / 20)] });
    expect(10 + 8 + 12).toBe(30);
  });
});

/** The shale well used in the answers: it loses 65% in its first year, and each year after that takes a smaller share. Barrels a day after `t` years, from 1,000. */
const DI = 1 / 0.35 - 1;
const rate = (t: number): number => 1000 / (1 + DI * t);
/** Barrels made in the first `t` years: the area under that curve. */
function made(t: number): number { return 365 * 1000 / DI * Math.log(1 + DI * t); }

describe('decline', () => {
  it('01: one shale well', () => {
    const years = [1, 2, 3, 4], lost = years.map((t) => 1 - rate(t) / rate(t - 1));
    figures('energy.decline-01', '1,000 350 40% 30% 5% 10% 1 2 3 4 60% 75% 950', {
      full: [...years.map((t) => num(rate(t))), ...lost.map((l) => pct(l)), num(Math.round(made(1) / 1000) * 1000), num(Math.round(made(5) / 1000) * 1000)],
      trap: [num(rate(0) - rate(1)), num(Math.round((rate(1) - rate(2)) / 10) * 10)], options: ['650'],
    });
    // The area under the curve, by adding up days.
    let slow = 0;
    for (let d = 0; d < 5 * 365; d++) slow += rate((d + 0.5) / 365);
    expect(slow / made(5)).toBeCloseTo(1, 4);
    expect(made(1) / made(5), 'nearly half').toBeCloseTo(0.45, 2);
  });
  it('02: a curve that is too high', () => {
    const curve = 12, real = curve * 150_000 / 180_000, well = 9;
    figures('energy.decline-02', '180,000 150,000 $12m $9m 12 24 1,000 10,000 5,000', { full: [$(real), $(curve - well), $(real - well)] });
    expect(1 - 150 / 180, 'one sixth').toBeCloseTo(1 / 6, 10);
    expect(1 - (real - well) / (curve - well), 'two thirds').toBeCloseTo(2 / 3, 10);
  });
  it('03: standing still', () => {
    const cost = (share: number) => 100_000 * share * 20_000 / 1e6;
    figures('energy.decline-03', '100,000 30% 15% $20,000 $1bn $700m 5,000', { short: ['30,000', $(cost(0.3)), $(1000 - cost(0.3))], full: ['(30,000)', '15,000', cell(cost(0.3)), cell(cost(0.15)), cell(1000 - cost(0.3)), cell(1000 - cost(0.15))], follow: ['35,000', usd(700e6 / 35_000)] });
  });
  it('04: a company that stops drilling', () => {
    // Five years of steady drilling: one batch of wells a month, each in the middle of its month.
    const output = (later: number) => Array.from({ length: 60 }, (_, k) => rate((k + 0.5) / 12 + later)).reduce((s, v) => s + v, 0);
    const path = [0, 1, 2, 3].map((t) => 100 * output(t) / output(0)), lost = [1, 2, 3].map((t) => 1 - path[t] / path[t - 1]);
    figures('energy.decline-04', '35% 40% 25% 20% 65% 1 2 3', { full: [...path.map((p) => num(p)), ...lost.map((l) => pct(l))] });
    expect(lost[0]).toBeGreaterThan(0.35);
    expect(lost[0]).toBeLessThan(0.4);
    expect(lost[2]).toBeLessThan(0.2);
  });
  it('05: whether to drill', () => {
    const cash = [6, 3, 2, 1, 1, 1], worth = pv(0.1, cash), npv = worth - 9, left = (oil: number) => oil * (1 - ROYALTY) * (1 - SEVERANCE) - 9;
    // Every barrel leaves less at a lower price. The breakeven is where the wells' cash is worth exactly the $9m.
    const share = 9 / worth, breakeven = (left(70) * share + 9) / (1 - ROYALTY) / (1 - SEVERANCE);
    figures('energy.decline-05', '$9m 10% $6m $3m $2m $1m 1 2 3 4 6 $70', {
      short: [$(npv), usd(breakeven)],
      full: [cell(6 / 1.1, 2), cell(3 / 1.21, 2), cell(2 / 1.331, 2), cell(pv(0.1, cash) - pv(0.1, [6, 3, 2]), 2), cell(14, 1), `$${num(worth, 2)}m`, $(npv), usd(left(70)), usd(left(70) * share), usd(breakeven)],
      follow: [`${num(100 * npv / 9)} cents`],
    });
    expect(1 - share, 'about a fifth').toBeCloseTo(0.2, 1);
    expect(cash[0] + cash[1], 'paid back in two years').toBe(9);
    expect(cash.reduce((s, c) => s + c, 0)).toBe(14);
  });
});

describe('nav', () => {
  it('01: the shortcut for cash that fades', () => {
    const value = 470 / (0.1 + 0.2);
    figures('energy.nav-01', '10 $470m 10% 20%', { full: [bn(value, 2), $(value, 0)] });
    expect(pv(0.1, fading(470, 0.2))).toBeCloseTo(value, 6);
  });
  it('02: what a terminal value does', () => {
    const five = fading(100, 0.15, 5), tv = five[4] * 1.02 / (0.1 - 0.02), wrong = pv(0.1, five) + tv / 1.1 ** 5, right = pv(0.1, fading(100, 0.15));
    figures('energy.nav-02', '$100m 15% 10% 2%', { full: [cell(right), cell(wrong), pct(wrong / right - 1)] });
  });
  it('03: NAV per share', () => {
    const wells = 1400 + 900, firm = wells - 200 - 50, equity = firm - 650, flowing = 1400 - 200 - 50 - 650;
    figures('energy.nav-03', '$1.4bn $900m $200m $50m $650m 70 million $9', {
      short: [bn(wells), bn(firm, 2), bn(equity), usd(equity / 70), '$7', usd(equity / 70 - Math.round(flowing / 70))],
      full: [cell(firm), cell(equity), cents(equity / 70), $(flowing), cents(flowing / 70)],
      follow: ['$2', $(Math.round((9 * 70 - flowing) / 10) * 10)],
      options: [cents(equity / 70), cents(wells / 70), cents(firm / 70), cents((wells - 650) / 70), $(250)],
    });
    expect(900 / equity, 'nearly two thirds').toBeCloseTo(0.64, 2);
  });
  it('04: what the rate does', () => {
    const rates = [0.08, 0.1, 0.15, 0.2], wells = (r: number) => 100 / (r + 0.15), late = (r: number) => 100 / (1 + r) ** 10;
    figures('energy.nav-04', '10 8% 10% 15% 20% $100m', { full: [...rates.flatMap((r) => [cell(wells(r)), cell(late(r))]), pct(1 - wells(0.2) / wells(0.1)), pct(1 - late(0.2) / late(0.1))] });
    for (const r of rates) expect(pv(r, fading(100, 0.15))).toBeCloseTo(wells(r), 6);
  });
  it('05: the price deck', () => figures('energy.nav-05', '$50 $60 $70 $80 $68 $65 $63 $4 $85', { full: [68, 65, 63].map((p) => usd(p - 4)) }));
  it('06: what the market believes', () => {
    const gap = 40 - 28, oil = 65 - gap / 1.5;
    figures('energy.nav-06', '$40 $28 $1.50 $65 $20 0.9 30%', { short: ['0.7', usd(oil)], full: [usd(gap), usd(oil), usd(20 - gap), '0.7'], points: ['0.7', usd(oil)] });
    expect(28 / 40).toBe(0.7);
    expect(1 - 28 / 40).toBeCloseTo(0.3, 10);
  });
  it('07: how fast they drill', () => {
    const worth = (wells: number) => pv(0.1, level(wells * 4, 500 / wells));
    figures('energy.nav-07', '500 $4m $2bn 25 50 100 0 10% $9m', {
      short: [$(25 * 4), '$850m', bn(worth(50))], full: ['20', '10', '5', ...[25, 50, 100].map((w) => cell(worth(w))), $(4 / 1.1 ** 20), $(9 * 25), $(9 * 100)],
      follow: [bn(9 * 500), bn(worth(100)), $(worth(25), 0)], options: ['$850m', bn(2000 / 1.1)], points: ['$850m'],
    });
    expect(worth(25)).toBeCloseTo(850, -1);
    expect(worth(25) / 2000, 'waiting takes more than half').toBeLessThan(0.5);
  });
  it('08: oil up 10%', () => {
    const at = (move: number) => { const kept = 50 * (1 + move), margin = kept - 25, wells = 2000 * margin / 25; return { kept, margin, wells, equity: wells - 800 }; };
    const down = at(-0.1), now = at(0), up = at(0.1);
    figures('energy.nav-08', '10% $50 $25 $2bn $800m $70', {
      short: [usd(up.kept), usd(up.margin), pct(up.margin / now.margin - 1), bn(up.wells), bn(now.equity), bn(up.equity)],
      full: [...[down, now, up].flatMap((s) => [usd(s.kept), usd(s.margin), `$${num(s.wells / 1000, 1)}bn`, `$${num(s.equity / 1000, 1)}bn`]), pct(up.equity / now.equity - 1), `(${pct(1 - down.equity / now.equity)})`],
      trap: [usd(70 * 1.1), usd(7 * (1 - ROYALTY) * (1 - SEVERANCE)), '$7'],
    });
  });
  it('09: its own pipelines', () => {
    const fee = 50 / (0.1 + 0.2), wells = 2000 - fee, pipes = 50 * 8;
    figures('energy.nav-09', '$50m $2.0bn 20% 60%', { short: [$(pipes)], full: [cell(wells), cell(pipes), cell(wells + pipes), $(wells + pipes - 2000, 0), $(fee, 0)] });
    expect(pv(0.1, fading(50, 0.2))).toBeCloseTo(fee, 6);
  });
});

describe('metrics', () => {
  it('01: EBITDAX', () => {
    const full = 1000 - 380, se = full - 60;
    figures('energy.metrics-01', '$1,000m $380m $60m', { short: [$(se), $(full)], full: [cell(se), cell(full), cell(-380), cell(-60)] });
  });
  it('02: two ways to book ten wells', () => {
    const kept = 8 * 10, failed = 2 * 10, se = [failed + kept / 10, kept / 10], fc = (kept + failed) / 10;
    figures('energy.metrics-02', '$10m $1bn 100 million 10 million', {
      full: [$(kept), $(kept + failed), $(failed), $(kept / 10), $(fc), $(se[0]), $(se[0] - fc), $(fc - se[1])],
      follow: [usd(1000 / 100), $(10 * 1000 / 100), '80 million', cents(1000 / 80), $(10 * 1000 / 80)],
    });
    expect(se[0] + 9 * se[1]).toBe(100);
    expect(10 * fc).toBe(100);
  });
  it('03: five ways to look at one producer', () => {
    const ev = 4000 + 1000;
    figures('energy.metrics-03', '$4bn $1bn $1.25bn 100,000 500m $40 $50 $400m', { full: [bn(ev), x(ev / 1250), usd(ev * 1e6 / 100_000), cents(ev / 500), x(40 / 50), pct(400 / 4000)] });
  });
  it('04: two deals per flowing barrel', () => {
    const deal = (perBarrel: number, margin: number, fades: number) => { const paid = perBarrel * 20_000 / 1e6, cash = 20_000 * 365 * margin / 1e6; return { paid, cash, multiple: paid / cash, worth: cash / (0.1 + fades) }; };
    const a = deal(50_000, 40, 0.12), b = deal(25_000, 15, 0.35);
    figures('energy.metrics-04', '$50,000 $25,000 20,000 $40 $15 12% 35% 10%', {
      short: [num(a.multiple, 1), num(b.multiple, 1)],
      full: [cell(a.paid), cell(b.paid), cell(a.cash), cell(b.cash), x(a.multiple), x(b.multiple), cell(a.worth), cell(b.worth), bn(a.worth), $(b.paid - b.worth, 0)],
    });
    expect((b.paid - b.worth) / b.paid, 'more than half').toBeGreaterThan(0.5);
  });
  it('05: the netback', () => {
    const at = (oil: number) => { const sold = oil - 2, royalty = sold * ROYALTY, tax = (sold - royalty) * SEVERANCE; return { royalty, tax, kept: sold - royalty - tax - 9 - 3 }; };
    const high = at(70), low = at(50);
    figures('energy.metrics-05', '$70 $2 5% 4.6% 7.5% $9 $3 $50 25% $10m 500,000 $20m', {
      short: [usd(high.kept)],
      full: [`(${cents(high.royalty)})`, `(${cents(low.royalty)})`, `(${cents(high.tax)})`, `(${cents(low.tax)})`, cents(high.kept), cents(low.kept), pct(1 - 50 / 70), pct(1 - low.kept / high.kept)],
      trap: [cents(70 - high.kept)], follow: [usd(9 / (1 - ROYALTY)), usd(10e6 / 500_000), usd(high.kept), usd(high.kept - 20)],
    });
    expect(high.kept / 70, 'about half').toBeCloseTo(0.52, 2);
    expect(high.kept - 20e6 / 500_000, 'nothing left with a $20m well').toBeLessThan(0);
  });
  it('06: $10 off the price', () => {
    const after = (pretax: number) => pretax * (1 - TAX), pretax = 100 - 5;
    figures('energy.metrics-06', '$10 10 million 25% 5% $100m five $200m', {
      short: [$(100), $(5), $(pretax), $(after(pretax), 0)],
      full: [cell(-100, 2), cell(5, 2), cell(-pretax, 2), cell(pretax * TAX, 2), cell(-after(pretax), 2)],
      follow: [$(50), $(pretax - 50), $(after(pretax - 50), 0), $(after(200)), $(200 * TAX)],
      options: [$(after(pretax), 0), $(after(100)), $(pretax), $(after(pretax), 2)], points: [$(100), $(after(pretax), 0), $(after(100))],
    });
  });
  it('07: a ceiling test', () => {
    const cut = 3000 - 2400;
    figures('energy.metrics-07', '10% 25% $3.0bn $2.4bn', { full: [cell(-cut), cell(cut * TAX), cell(-cut * (1 - TAX))] });
  });
  it('08: ten times against four times', () => {
    figures('energy.metrics-08', '$1bn $100m $600m 300,000 100,000 70,000', { short: ['$900m', '$400m'], full: [x(10), x(4), cell(10 * 1000), cell(4 * 1000), cell(-100), cell(-600), cell(900), cell(400), x(10_000 / 900), x(4000 / 400), num(100_000 - 70_000)] });
  });
});

describe('price', () => {
  it('01: a made-up curve', () => figures('energy.price-01', '$80 $72'));
  it('02: what storage costs', () => {
    const store = 0.3 * 12, interest = 60 * 0.04;
    figures('energy.price-02', '$75 $70 $67 $60 $66 $69 30 4% 2020', { full: [cents(store), cents(interest), cents(store + interest), usd(60 + store + interest)], follow: [cents((70 + 67) / 2)] });
  });
  it('03: gas at Waha', () => {
    const day = (gas: number) => 1000 * 70 + 3000 * gas;
    figures('energy.price-03', '$3.00 $0.50 1,000 3,000 $70 $1.00 2026', { full: [cents(3 - 0.5), usd(70_000), usd(9000), '($3,000)', usd(day(3)), usd(day(-1))] });
  });
  it('04: a swap, a collar and a put', () => {
    const swap = 70, collar = (p: number) => Math.min(80, Math.max(60, p)), put = (p: number) => Math.max(60, p) - 3, three = (p: number) => p + Math.max(0, 60 - p) - Math.max(0, 50 - p);
    says(all, 'energy.price-04', { full: [50, 70, 90].map((oil) => [oil, oil, swap, collar(oil), put(oil)].map((v) => usd(v)).join(' | ')) });
    figures('energy.price-04', '$70 $60 $80 $3 $50 $90 $40', { full: [usd(put(50)), usd(put(70)), usd(put(90))], trap: [usd(90 - collar(90))], follow: [usd(three(40)), usd(three(40) - 40)] });
  });
  it('05: half swapped', () => {
    const at = (oil: number) => { const sold = 10 * oil, swap = 5 * (70 - oil); return { sold, swap, total: sold + swap, each: (sold + swap) / 10 }; };
    const low = at(50), high = at(90);
    figures('energy.price-05', '$70 $50 $90 70 50 90 $400m 12 million 10 million', {
      short: [usd(low.each), usd(high.each), $(low.swap)], full: [...[low, high].flatMap((s) => [cell(s.sold), cell(s.swap), cell(s.total), usd(s.each)]), `${10 / 2} million`, usd(70 - 50)],
      trap: [$(high.total), $(low.swap)], follow: [$(400 - low.swap), `${12 - 10} million`, usd(90 - 70), $((12 - 10) * (90 - 70))],
    });
  });
  it('06: how much debt decides', () => {
    const hedged = 1000 - 0.4 * (1000 - 650);
    figures('energy.price-06', '$50 $1,000m $70 $650m $500m $3,000m 60% $1bn', { full: [x(500 / 650), x(3000 / 650), cell(hedged), x(500 / hedged), x(3000 / hedged)] });
    expect(3000 / 650).toBeGreaterThan(4);
    expect(3000 / hedged).toBeLessThan(4);
  });
});

describe('midstream', () => {
  it('01: a fee on every barrel', () => {
    const year = 300_000 * 2 * 365 / 1e6;
    figures('energy.midstream-01', '$2 300,000 15%', { short: [$(year)], full: [$(year), $(year * 0.15, 0)], options: [$(year)] });
  });
  it('02: three contracts', () => {
    const liquids = 50, gas = 50, replace = 40, fee = 20 * 0.5, down = liquids * 0.7;
    figures('energy.midstream-02', '$50m $40m 30% 50 20 million 10% $100m 90% 100,000 $1 60,000', { full: [cell(fee, 1), cell(0.1 * (liquids + gas), 1), cell(liquids - replace, 1), cell(0.1 * (down + gas), 1), cell(down - replace, 1), '$10m'], follow: [usd((100_000 - 60_000) * 1)] });
  });
  it('03: a partnership and the tax rate', () => figures('energy.midstream-03', '90% 35% 21% $100 2014 2018 2026 1', { full: [usd(100 * 0.35), usd(100 * 0.21), usd(100 * (1 - 0.35)), usd(100 * (1 - 0.21))] }));
  it('04: whether a payout is covered', () => {
    const cash = 500 - 100 - 50;
    figures('energy.midstream-04', '$500m $100m $50m $280m $90m 0.9 $300m', {
      short: [$(cash), num(cash / 280, 2), pct((cash - 280) / 500)], full: [cell(cash), x(cash / 280, 2), cell(cash - 280), $(500 - 100 - 90), num((500 - 100 - 90) / 280, 1)],
      follow: [$(cash - 280), $(300 - (cash - 280))], options: [num(cash / 280, 2), num(500 / 280, 2), num(400 / 280, 2), num(280 / cash, 2)],
    });
    expect((310 - 280) / (cash - 280), 'less than half the cushion').toBeLessThan(0.5);
  });
  it('05: a multiple and a yield', () => {
    const ev = 9 * 500, equity = ev - 1700;
    figures('energy.midstream-05', '$280m 10% $500m $1,700m 8% $600m $100m', { short: [bn(equity)], full: [x(9), cell(ev), cell(equity), fmt(280 / equity, 'pct', { decimals: 1 }), bn(280 / 0.08)], follow: [$(9 * 100)] });
    expect(600 / 100, 'six times').toBe(6);
  });
  it('06: the biggest customer', () => {
    const cut = 200 * 0.75, gone = 300;
    figures('energy.midstream-06', '$200m $500m $2.0bn $300m', { full: [cell(cut), cell(300 + cut), x(2000 / 500), x(2000 / (300 + cut)), x(2000 / gone)], follow: [num(2000 / gone, 1)] });
  });
});

describe('finance', () => {
  it('01: the borrowing base', () => {
    const spring = 800 * 0.6, fall = 600 * 0.6;
    figures('energy.finance-01', '60% $800m $420m $600m 50% 65%', { short: [$(spring), $(fall), $(420 - fall)], full: [cell(spring), cell(fall), cell(spring - 420), cell(fall - 420)], follow: [$(420 - fall)] });
  });
  it('02: the price on closing day', () => {
    figures('energy.finance-02', '$500m 1 $10m $8m 15% 1,000', { short: [$(500 - 3 * 10)], full: [$(3 * 10), $(500 - 3 * 10 + 8)] });
  });
  it('03: the price of land', () => {
    const land = (each: number) => 900 - 10_000 * each / 1e6, acre = (each: number) => land(each) * 1e6 / 20_000;
    figures('energy.finance-03', '$900m 20,000 10,000 $40,000 $30,000 $50,000 200 $4m 10% 20 1,000 500', {
      short: [$(900 - land(40_000)), $(land(40_000)), usd(acre(40_000)), usd(900e6 / 20_000)],
      full: [30_000, 40_000, 50_000].map((e) => `${usd(e)} | ${cell(900 - land(e))} | ${cell(land(e))} | ${usd(acre(e))}`).concat([$(land(40_000) / 200), $(Math.round(pv(0.1, level(20 * 4, 10)) / 10) * 10)]),
      trap: [usd(45_000)], options: [usd(acre(40_000)), usd(900e6 / 20_000), usd(400e6 / 20_000), usd(900e6 / 10_000)],
    });
  });
  it('04: longer wells and one head office', () => {
    const saved = 2 * 6 - 9;
    figures('energy.finance-04', '$100m $6m $9m 200 $200m $150m', { short: [$(100 * 5)], full: [$(2 * 6), $(saved), $(200 * saved)], follow: [$(200 - 150)] });
  });
  it('05: a producer as a buyout', () => {
    const left = (debt: number, upkeep: number) => 100 - debt * 100 * 0.09 - upkeep;
    figures('energy.finance-05', '$100m $15m $60m 9% 5 1.5 8%', { short: [$(5 * 100 * 0.09), $(left(5, 15)), $(-left(5, 60))], full: [cell(-45, 1), cell(-1.5 * 100 * 0.09, 1), cell(left(5, 15), 1), cell(left(5, 60), 1), cell(left(1.5, 60), 1)] });
  });
  it('06: someone else pays for the wells', () => {
    const cost = 20 * 9;
    figures('energy.finance-06', '20 $9m 90% 80% 15% 10% $100m $50m $200m', { full: [$(cost), $(cost * 0.9), $(cost * 0.1)], follow: [$(100 - 50)] });
  });
});

describe('power', () => {
  it('01: a utility’s year', () => {
    const equity = 10_000 * 0.5, profit = equity * 0.1, tax = profit / (1 - TAX) * TAX, interest = (10_000 - equity) * 0.05;
    figures('energy.power-01', '$10bn 10% $1bn 5% $5bn 25% $1,500m $400m', { short: [$(profit), $(1000 * 0.5 * 0.1)], full: [cell(interest), cell(profit), cell(tax), cell(1500 + 400 + interest + profit + tax)], options: [$(profit)] });
    // The sector engine builds the same year from the same inputs.
    const year = utilityYear({ rateBase: 10_000, equityShare: 0.5, allowedReturn: 0.1, debtCost: 0.05, operating: 1500, depreciation: 400, capex: 1000, tax: TAX });
    expect(year.netIncome).toBeCloseTo(profit, 9);
    expect(year.revenue).toBeCloseTo(1500 + 400 + interest + profit + tax, 9);
  });
  it('02: the spark spread', () => {
    const mwh = 500 * 8760 * 0.6;
    figures('energy.power-02', '7 10 $3 $40 $25 500 60% $6', {
      short: [usd(7 * 3), usd(40 - 7 * 3)], full: [usd(7 * 3), usd(10 * 3), usd(40 - 21), usd(40 - 30), usd(25 - 21), `${num(mwh / 1e6, 1)} million`, $(mwh * 19 / 1e6, 0)],
      follow: [usd(10 * 3), usd(10 * 6), usd(7 * 6), usd(30 - 21), usd(60 - 42)],
    });
    expect(25 - 30, 'the old plant stays off').toBeLessThan(0);
  });
  it('03: a loan sized on a contract', () => {
    const mwh = 100 * 8760 * 0.25, sales = mwh * 55 / 1e6, cash = sales - 1.5, pay = cash / 1.3, loan = pv(0.06, level(pay, 15));
    figures('energy.power-03', '100 25% $55 $1.5m 1.3 15 6% $110m 4 2023 2025 2026 2027 2030', { short: [$(cash), $(pay), $(loan, 0)], full: [num(mwh), $(sales), $(cash), $(pay), $(loan, 0), $(110 - loan, 0)] });
    expect(loan / cash, 'more than seven times').toBeGreaterThan(7);
  });
  it('04: one more point', () => {
    const worth = (r: number, years: number) => pv(r, level(10, years)), drop = (years: number) => 1 - worth(0.08, years) / worth(0.07, years);
    figures('energy.power-04', '20 $10m 7% 8% 5', { full: ['At 7% | At 8% | Change', ...[20, 5].flatMap((y) => [cell(worth(0.07, y), 1), cell(worth(0.08, y), 1), `(${pct(drop(y), 1)})`])], options: [pct(drop(20))] });
  });
});

describe('exports and data centers', () => {
  it('midstream 07: when a buyer skips a cargo', () => {
    // A million BTU: the gas at 115% of Henry Hub and the ship are paid only if the buyer takes it, and the fee is owed either way.
    const gas = 4 * 1.15, take = gas + 1.4, fee = 2.5, ships = (abroad: number) => abroad - take - fee, money = (v: number) => fmt(v, 'usd', { decimals: 2 });
    const row = (abroad: number, then: string) => `${money(abroad)} | ${money(ships(abroad))} | ${money(-fee)} | ${then}`;
    figures('energy.midstream-07', '$4.00 $1.40 115% $2.50 2020 2026 130', { full: [money(gas), money(take), row(10, 'takes it'), row(7, 'takes it, to lose less'), row(5, 'skips it'), pct(17.7 / 113.2)] });
    for (const abroad of [10, 7]) expect(ships(abroad)).toBeGreaterThan(-fee);
    expect(ships(5)).toBeLessThan(-fee);
  });
  it('power 05: how much gas a data center needs', () => {
    const mwh = 1000 * 24, burned = mwh * 7, feet = burned / 1e6;
    figures('energy.power-05', '4.5% 12% 40% 2025 2026 2030 1 1,000 7 113bn 85% 12', { full: [`${num(mwh)} megawatt-hours`, `${num(burned)} MMBtu`, `${num(feet, 2)} billion`, `Thirty would need about ${num(30 * feet)} billion`, '4%'] });
    expect(30 * feet / 113, 'more than 4%').toBeGreaterThan(0.04);
    expect(30 * feet / 113).toBeLessThan(0.05);
  });
  it('basics 09: OPEC and oil and gas transition', () => {
    // Years in two public forecasts, the IEA’s and OPEC’s, both of 2026
    figures('energy.basics-09', '2026 2030 2050');
  });
  it('price 07: WTI vs Brent', () => {
    figures('energy.price-07', '2010 $20');
  });
  it('finance 07: Permian acquisition template', () => {
    const wells = 20_000 * 35_000, left = 1.2e9 - wells, perAcre = left / 15_000;
    figures('energy.finance-07', '$1.2bn 20,000 15,000 $35,000 $300m', { short: [`about $${num(Math.round(perAcre / 1000) * 1000)} an acre`, `${1.2e9 / 300e6} times EBITDAX`], full: [$(wells / 1e6), $(left / 1e6), `$${num(Math.round(perAcre))}`, '4.0x'] });
  });
});

it('checks the figures in every question', () => {
  expect(all.map((q) => q.id).filter((id) => !checked.has(id))).toEqual([]);
});
