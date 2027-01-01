/**
 * The figures in the founder finance answers. Each one is worked out here from the inputs in the question, and then looked for in the text.
 * `figures` also fails on a figure that is in the text and was neither given nor worked out, so a slip in a number cannot hide.
 */
import { describe, expect, it } from 'vitest';
import { questions as captable } from '~/content/questions/founder/captable';
import { questions as runway } from '~/content/questions/founder/runway';
import { questions as safe } from '~/content/questions/founder/safe';
import { questions as terms } from '~/content/questions/founder/terms';
import { questions as unit } from '~/content/questions/founder/unit';
import { questions as vc } from '~/content/questions/founder/vc';
import type { Question } from '~/core/exercise';
import { fmt, plain, say } from '~/core/fmt';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...captable, ...safe, ...terms, ...unit, ...runway, ...vc];

/** Millions in a sentence: "$12m", "$2.5m". */
const $ = (v: number, decimals?: number): string => say(v, 'usdm', decimals);
/** Millions in a table, always with the same decimals: "$12.0m", "($4.0m)". */
const cell = (v: number, decimals = 1): string => fmt(v, 'usdm', { decimals });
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

describe('cap tables', () => {
  it('01: a priced round', () => {
    const pre = 8, money = 2, post = pre + money, investor = money / post, you = 0.6 * (1 - investor), wrong = money / pre;
    figures('founder.captable-01', '$2m $8m 60% 100% 8 million', {
      short: [pct(investor), $(post), '80%', pct(you), $(0.6 * pre)],
      full: [cents(pre / 8), `${num(money / (pre / 8))} million`, '4.8m', '3.2m', '2.0m', '10.0m', '40%', pct(you), pct(0.4 * (1 - investor)), pct(investor), pct(0.6 * (1 - wrong))],
      trap: [pct(wrong)], points: [$(0.6 * pre)], follow: ['$30m', $(0.6 * pre), $(30 * you)],
      options: [pct(investor), pct(you), pct(wrong), pct(0.6 * (1 - wrong)), pct(0.6 - investor), pct(0.6 - wrong), '20 points', '12 points', $(post)],
    });
    expect(you * post).toBeCloseTo(0.6 * pre, 10);
    expect(you - 0.6 * (1 - wrong), 'three points').toBeCloseTo(0.03, 10);
    expect(0.6 * investor, 'twelve points').toBeCloseTo(0.12, 10);
  });
  it('02: whose side the pool comes from', () => {
    const investor = 2 / 10, pool = 0.1, first = 1 - investor - pool, plan = 0.015 + 4 * 0.005 + 3 * 0.0025;
    const cheaper = 2 / 9.5;
    figures('founder.captable-02', '$2m $8m 10% 18 1.5% 0.5% 0.25% 5%', {
      short: [pct(investor), pct(first), pct(1 - investor), $(pool * 10), $(8 - pool * 10)],
      full: [pct(1 - investor), pct(first), pct((1 - pool) * (1 - investor)), pct((1 - pool) * investor), pct(plan, 2), pct(1 - investor - 0.05)],
      follow: ['$8m with a 10% pool, or $7.5m with a 5% pool', '$9.5m', pct(cheaper), pct(1 - cheaper - 0.05), pct(first)], points: [pct(first), pct(1 - investor), $(7)],
    });
    expect(first * 10, 'what the founders hold is worth $7m').toBeCloseTo(7, 10);
  });
  it('03: vesting', () => {
    const keeps = (months: number) => months < 12 ? 0 : Math.min(1, months / 48);
    figures('founder.captable-03', '18 4 million 6 12 48 100% 30 83 1 million $0.50 4 2025 $75m $15m 2027 $15.48m $77.39m', { short: [pct(keeps(18), 1)], full: [pct(keeps(12)), pct(keeps(18), 1), ...[12, 18, 48].map((m) => `${num(4 * keeps(m), 1)}m`), usd(1e6 * 0.5)], points: [pct(keeps(18), 1)] });
    expect(keeps(6)).toBe(0);
  });
  it('04: options for the first engineer', () => {
    figures('founder.captable-04', '409 $1.00 $0.30 60,000 10 million $50m 90 12 10,000 20%', { full: [pct(60_000 / 10e6, 1), cents(50 / 10), usd(60_000 * (50 / 10 - 0.3))] });
    expect(10_000 / 10e6, 'a tenth of one percent').toBeCloseTo(0.001, 10);
  });
});

describe('SAFEs', () => {
  it('01: a SAFE against a note', () => {
    const interest = 500_000 * 0.06 * 2;
    figures('founder.safe-01', '$500,000 6% 18 24 $5m $20m', { full: [usd(interest), usd(500_000 + interest)], follow: [pct(0.5 / 5), $(20 * 0.5 / 5)] });
  });
  it('02: a post-money cap', () => {
    const own = 0.5 / 5, shares = 9 * own / (1 - own), price = 20 / (9 + shares), a = 5 / price, total = 9 + shares + a;
    // A round below the cap: the SAFE converts at the round's own price, and its shares are part of the $3m.
    const low = 0.5 / 3;
    figures('founder.safe-02', '$500,000 $5m 20% 9 million 100% $20m $3m', {
      short: [pct(own * 0.8), pct(1 - own), pct((1 - own) * 0.8)],
      full: [`${num(shares)} million`, cents(0.5 / shares), `${num(9 + shares)} million`, cents(price), ...[9, shares, a, total].flatMap((s) => [`${num(s, 1)}m`, cell(s * price)]), ...[9, shares, a].map((s) => pct(s / total)), '$0.5m', $(5.5), pct(0.5 / 5.5, 1)],
      trap: ['80%'], follow: [pct(low), pct(own), '$0.5m'], options: [pct(own), pct(0.5 / 5.5, 1)], points: [pct(own * 0.8)],
    });
    expect(1 - 2 * own).toBe(0.8);
  });
  it('03: a cap or a discount', () => {
    const off = (round: number) => round * 0.8, pays = (round: number) => Math.min(off(round), 8);
    figures('founder.safe-03', '$8m 20% $9m $400,000', {
      short: [$(off(9)), $(off(20)), '$20m', $(8 / 0.8)], full: [5, 9, 10, 20].flatMap((r) => [`${$(r)} | ${cell(off(r))} | ${cell(8)} | ${cell(pays(r))}`]).concat([pct(0.4 / pays(9), 2), '5.0%']),
      trap: [$(8 * 0.8)], follow: [pct(8 / 20)], options: [$(off(9)), $(6.4)], points: ['$10m'],
    });
    expect(0.4 / 8).toBe(0.05);
  });
  it('04: three SAFEs and a round', () => {
    const safes = [0.5 / 5, 0.9 / 9, 0.96 / 12], sold = safes.reduce((s, v) => s + v, 0), before = 1 - sold, keep = 1 - 0.2 - 0.1, after = before * keep;
    figures('founder.safe-04', '$500,000 $900,000 $960,000 $5m $9m $12m 20% 10% 100%', {
      short: [...safes.map((s) => pct(s)), pct(sold), pct(before), pct(0.3), pct(keep), pct(after, 1), '$2.4m'],
      full: [...safes.map((s) => fmt(s * keep, 'pct', { decimals: 1 })), pct(after, 1), '10.0%', '20.0%', '100.0%'],
      trap: [$(0.5 + 0.9 + 0.96, 2), pct(2.36 / 12, 1)], follow: ['50%', pct(after * 0.8 * 0.8)], points: ['50%'],
    });
    expect(after + sold * keep + 0.3).toBeCloseTo(1, 10);
    expect(0.5 + 0.9 + 0.96, 'less than $2.4m').toBeLessThan(2.4);
  });
});

/** What an investor gets in a sale. They always take the better of the preference and turning into common. */
function takes(sale: number, own: number, o: { in: number; times?: number; shares?: boolean; stop?: number }): number {
  const first = Math.min(sale, o.in * (o.times ?? 1)), pref = o.shares ? first + own * (sale - first) : first;
  return Math.max(o.stop ? Math.min(pref, o.in * o.stop) : pref, own * sale);
}

describe('who gets paid first', () => {
  const plain1x = (sale: number) => takes(sale, 0.25, { in: 10 });
  it('01: a plain 1x', () => {
    figures('founder.terms-01', '$10m 25% 1 $30m $8m $60m $25m', {
      short: [$(plain1x(30)), $(30 - plain1x(30)), $(0.25 * 30), $(10 / 0.25)],
      full: [8, 30, 40, 60].flatMap((s) => [cell(Math.min(10, s)), cell(0.25 * s), cell(plain1x(s))]).concat([30, 40, 60].map((s) => cell(s - plain1x(s)))),
      trap: [$(takes(30, 0.25, { in: 10, shares: true }))], follow: ['1%', usd(0.01 * 20e6), 'Common is 75%', usd(0.01 * 0.75 * 30e6), $(10 + 30)],
      options: [$(10), $(20), $(7.5), $(22.5), $(15), $(17.5), $(12.5)], points: [$(40)],
    });
    expect(8 - plain1x(8)).toBe(0);
    expect(10 + 0.25 * 30).toBe(17.5);
  });
  it('02: participating', () => {
    const part = (s: number) => takes(s, 0.25, { in: 10, shares: true }), stops = (s: number) => takes(s, 0.25, { in: 10, shares: true, stop: 2 });
    figures('founder.terms-02', '$10m 25% $60m 1 2', {
      short: [$(60 - 10), $(part(60)), $(plain1x(60)), $(part(60) - plain1x(60))],
      full: [...[20, 30, 60, 100].map((s) => `${$(s)} | ${cell(plain1x(s))} | ${cell(part(s))} | ${cell(stops(s))}`), $(20 / 0.25), $(25)],
      trap: [$(7.5)], follow: ['$30m', $(takes(30, 0.25, { in: 10, times: 2 })), $(30 - takes(30, 0.25, { in: 10, times: 2 }))], points: [$(part(60)), $(plain1x(60))],
    });
    for (const s of [40, 100, 1000]) expect(part(s) - plain1x(s)).toBeCloseTo(7.5, 10);
  });
  it('03: a round at a lower price', () => {
    const old = 5, price = 2.5, had = 10, mine = 2, sold = 5 / price, wa = old * (had + 5 / old) / (had + sold);
    const own = (converts: number) => { const total = had - mine + converts + sold; return [had - mine, converts, sold].map((s) => pct(s / total, 1)); };
    const none = own(mine), avg = own(mine * old / wa), full = own(mine * old / price);
    figures('founder.terms-03', '2 million $5 $2.50 10 million $5m 1 million 10 1 2', {
      short: [`${num(mine * old / price)} million`, cents(wa), `${num(mine * old / wa, 1)} million`],
      full: [...[0, 1, 2].map((i) => `${none[i]} | ${avg[i]} | ${full[i]}`), cents(old), cents(wa), '11 over 12'],
    });
    expect(wa).toBeCloseTo(5 * 11 / 12, 10);
  });
  it('04: two offers', () => {
    const a = (s: number) => s - takes(s, 0.2, { in: 10, times: 2, shares: true }), b = (s: number) => s - takes(s, 0.25, { in: 10 });
    const cross = 16 / (0.8 - 0.75);
    figures('founder.terms-04', '$10m $40m 2 $30m 1', {
      short: [pct(10 / 50), pct(10 / 40), $(20), $(100), $(a(100)), $(b(100)), $(cross)],
      full: [...[50, 100, 300, 500].map((s) => `${$(s)} | ${cell(a(s))} | ${cell(b(s))}`), '80%', '75%', $(20), $(cross)],
      follow: [$(20), '20%', '$80m'], options: [$(cross), '80%', '75%', $(20)], points: ['20%', '25%', $(20)],
    });
    expect(a(cross)).toBeCloseTo(b(cross), 8);
    // Keep the 2x and drop the sharing: the first offer is ahead above $80m.
    const fixed = (s: number) => s - takes(s, 0.2, { in: 10, times: 2 });
    expect(fixed(80)).toBeCloseTo(b(80), 10);
    expect(fixed(81)).toBeGreaterThan(b(81));
    expect(fixed(79)).toBeLessThan(b(79));
  });
});

describe('unit economics', () => {
  it('01: one customer', () => {
    const keep = 50 - 10, months = 1 / 0.04, worth = keep * months;
    figures('founder.unit-01', '$50 $10 4% $300 5% 100 1', {
      short: [usd(keep), num(months), usd(worth), usd(keep / 0.05)], full: [usd(keep), `${num(months)} months`, usd(worth), x(worth / 300), num(300 / keep, 1), num(worth / 300, 1), usd(100 * 300)],
      trap: [usd(50 / 0.04)], options: [usd(worth), usd(50 / 0.04), usd(keep), pct(1 - 0.96 ** 12), '25 months'], points: [usd(keep), num(worth / 300, 1), num(300 / keep, 1)], follow: ['25'],
    });
    // The average stay really is one over the share that leaves, counted customer by customer.
    let stay = 0;
    for (let m = 0; m < 5000; m++) stay += 0.96 ** m;
    expect(stay).toBeCloseTo(months, 6);
  });
  it('02: a ratio of five', () => {
    figures('founder.unit-02', '$50 $35 2% 4% $500 $700', { short: [usd(50 / 0.02), usd(35 / 0.04), num(35 / 0.04 / 700, 2)], full: [usd(50 / 0.02), usd(35 / 0.04), x(2500 / 500), x(875 / 700, 2), num(500 / 50), num(700 / 35)] });
  });
  it('03: a shirt', () => {
    const left = (price: number) => price - 15 - 8 - 2 - 5, full = left(60), sale = left(60 * 0.8);
    figures('founder.unit-03', '$60 $15 $20 $8 $2 $5 20% $10,000 1', {
      short: [usd(60 - 15 - 20), usd(full - 20), num(10_000 / (full - 20)), usd(60 * 0.8), usd(20 - sale)],
      full: [usd(full), usd(sale), usd(full - 20), `(${usd(20 - sale)})`, usd(60 / full)], trap: [pct((60 - 15) / 60), usd(45)],
      follow: [usd(full), usd(full - 20), usd(full - 20 + 0.5 * full)], points: [usd(full - 20)],
    });
  });
  it('04: old customers who pay more', () => {
    const now = 90 * 12_500, nrr = now / 1e6;
    figures('founder.unit-04', '10% 100 $10,000 90 $12,500 $20m $25m 80%', {
      short: ['$1m', $(now / 1e6, 3), pct(nrr, 1), pct(nrr ** 5 - 1)], full: [usd(100 * 10_000), `(${usd(10 * 10_000)})`, usd(now), '(10)', pct(0.9), pct(nrr, 1), $(20 * nrr), $(25 - 20 * nrr), $(20 * 0.8), $(25 - 20 * 0.8)],
      points: [pct(nrr, 1), pct(0.9)],
    });
  });
  it('05: a marketplace', () => {
    const keeps = 50 * 0.12, fees = 50 * 0.03;
    figures('founder.unit-05', '$50m 12% 3% 15% 30%', {
      short: [$(keeps), $(fees), $(keeps - fees), $(50 * 0.15)], full: [cell(50), cell(-(50 - keeps)), cell(-37.5), cell(keeps), cell(50 - 37.5)], options: [$(keeps), $(50 - keeps), $(50 + keeps)], points: [$(keeps)],
    });
    expect((50 - 37.5) / keeps, 'about twice as much').toBeCloseTo(2.1, 1);
  });
});

/** Months of losses until sales cover the costs, in dollars. */
function climb(growth: number, costs: number, cash: number): { sales: number[]; left: number[]; need: number; good: number; out: number | null } {
  const sales: number[] = [], left: number[] = [];
  let s = 100_000, c = cash, need = 0, good = 0, out: number | null = null;
  for (let m = 1; m <= 24; m++, s *= 1 + growth) {
    c += s - costs; sales.push(s); left.push(c);
    if (s < costs) need += costs - s; else if (!good) good = m;
    if (c < 0 && out === null) out = m;
  }
  return { sales, left, need, good, out };
}
const thousands = (v: number): string => usd(Math.round(v / 1000) * 1000);

describe('runway', () => {
  it('01: months left', () => {
    const burn = 400_000 - 150_000, more = burn + 5 * 12_000, left = (b: number) => 3e6 / b;
    figures('founder.runway-01', '$3m $400,000 $150,000 $12,000 18 24', {
      short: [usd(burn)], full: [usd(400_000 + 60_000), usd(burn), usd(more), num(left(burn), 1), num(left(more), 1)], trap: [num(left(400_000), 1)],
      follow: ['$30,000', usd(burn + 30_000), num(left(burn + 30_000), 1)], options: ['12 months', num(left(400_000), 1), `${num(left(150_000))} months`], points: [usd(burn)],
    });
    expect(left(burn)).toBe(12);
    expect(left(more)).toBeLessThan(10);
  });
  it('02: growing into the costs', () => {
    const base = climb(0.1, 200_000, 500_000), slow = climb(0.08, 200_000, 500_000), lean = climb(0.1, 180_000, 500_000);
    figures('founder.runway-02', '$100,000 10% $200,000 $500,000 8% $20,000 9% 1', {
      short: [`on the way: ${thousands(200_000 - base.sales[0])}, then ${thousands(200_000 - base.sales[1])}, then ${thousands(200_000 - base.sales[2])} and so on`, `come to about ${thousands(base.need)}`, `with about ${thousands(500_000 - base.need)} left`, `cut ${usd(20_000)} a month now, which brings the total I need down to about ${thousands(lean.need)}`],
      trap: [`Dividing ${usd(500_000)} by this month’s ${usd(200_000 - 100_000)} loss and saying five months`],
      full: [...[1, 2, 3, 6, 8, 9].map((m) => { const s = base.sales[m - 1]; return `${m} | ${thousands(s)} | ${s < 200_000 ? `(${thousands(200_000 - s)})` : 'none'} | ${thousands(base.left[m - 1])}`; }), `Grows 10%, costs ${usd(200_000)} | ${thousands(base.need)} | ${thousands(500_000 - base.need)} to spare`, `Grows 8%, costs ${usd(200_000)} | ${thousands(slow.need)} | you run out`, `Grows 10%, costs ${usd(180_000)} | ${thousands(lean.need)} | ${thousands(500_000 - lean.need)} to spare`, `takes ${thousands(base.need - lean.need)} off what you need`],
      follow: ['10%, 9%, 8% and so on takes sales to about $170,000'], points: [thousands(base.need)],
    });
    expect(base.good, 'makes money in month nine').toBe(9);
    expect(slow.out, 'runs out in month seven').toBe(7);
    expect(Math.log(2) / Math.log(1.1), 'a little over seven months to double').toBeCloseTo(7.3, 1);
    // Growth that loses a point a month stops near $170,000.
    let s = 100_000;
    for (let g = 10; g > 0; g--) s *= 1 + g / 100;
    expect(Math.round(s / 10_000) * 10_000).toBe(170_000);
  });
  it('03: the burn multiple', () => {
    figures('founder.runway-03', '$4m $5m $6m $2m 1.5 2 $8m $15m', { short: [num(4 / 5, 1), num(6 / 2, 1)], full: [num(4 / 5, 1), num(6 / 2, 1), $(8 / (4 / 5)), $(8 / 3)], points: ['such as $4m over $5m'], follow: [num(3, 1), usd(6e6 * 0.25 * 0.5), num(6 / (2 + 0.75), 1)] });
  });
  it('04: cutting early', () => {
    const cash = (months: number) => 1.2 - 0.2 * months;
    figures('founder.runway-04', '$1.2m $200,000 10% $5,000', { full: [0, 2, 4].map((m) => `${cell(cash(m))} | ${num(cash(m) / 0.1)}`), follow: [usd(5 * 5000 * 12 * 0.9), usd(5 * 5000)] });
    expect(1.2 / 0.2, 'six months').toBeCloseTo(6, 10);
  });
});

describe('investors', () => {
  it('01: one fund', () => {
    const fund = 25 * 4, back = 8 * 4, want = 3 * fund, two = want - back;
    figures('founder.vc-01', '$100m $4m 25 2% 20% $20m $1bn $50m 15 8 2', { short: [$(back), $(want), $(two)], full: [$(15 * 4), $(back), $(2 * 4), $(two), $(fund), $(want), $(two / 2), '33', $(want - fund), $((want - fund) * 0.2)], options: [$(two), $(want)] });
    expect(fund).toBe(100);
    expect(15 + 8 + 2).toBe(25);
    expect(two / 2 / 4, 'more than 33 times').toBeCloseTo(33.5, 10);
    expect(0.2 * 20, 'a fifth of $20m is their money back').toBe(4);
  });
  it('02: a sale that pays back the fund', () => {
    const share = [0.2, 0.2 * 0.8, 0.2 * 0.8 * 0.8], sale = share.map((s) => 100 / s);
    figures('founder.vc-02', '20% $100m $30m 40%', {
      short: ['$780m', $(sale[0]), pct(share[1]), pct(share[2], 1), '$4m'], full: [...share.map((s, i) => `${fmt(s, 'pct', { decimals: 1 })} | ${$(sale[i], 0)}`), $(30 * 0.4), $(30 * share[2], 2)],
      points: [$(500), pct(share[2], 1), '$780m'], trap: [$(500)], follow: [$(30 * 0.2)],
    });
    expect(Math.round(sale[2] / 10) * 10).toBe(780);
    expect(30 * share[2]).toBeLessThan(4);
  });
  it('03: working back from a sale', () => {
    const price = (sale: number, later: number, times: number) => { const end = 5 * times / sale, now = end / (1 - later); return { end, now, post: 5 / now, pre: 5 / now - 5 }; };
    const p = price(500, 0.4, 10);
    figures('founder.vc-03', '$5m $500m 40% 10 1 20% 15', {
      short: [$(p.pre), $(50), pct(p.end), pct(p.now, 1), $(p.post)], full: [$(50), pct(p.end), pct(p.now, 1), $(p.post), $(p.pre), pct(10 ** (1 / 7) - 1), $(800), $(price(800, 0.4, 10).pre, 0), $(price(500, 0.2, 10).pre), $(price(500, 0.4, 15).pre)],
      trap: [$(50), pct(p.end), pct(p.end * 0.6)], points: [$(50), pct(p.end), $(p.post), $(p.pre)],
    });
    expect(0.06 * 500 / 5, 'six times').toBeCloseTo(6, 10);
    expect(10 / 3, 'a little over three').toBeCloseTo(3.3, 1);
  });
  it('04: all of a little or a little of a lot', () => {
    figures('founder.vc-04', '$10m 15% 100%', { short: [$(10 / 0.15, 0)], full: [$(10 / 0.15, 0)] });
  });
});

it('checks the figures in every question', () => {
  expect(all.map((q) => q.id).filter((id) => !checked.has(id))).toEqual([]);
});
