/**
 * The mental math answers, worked out again. Percentages and multiples come from the sum itself, compounding from the finance engine, the
 * estimates from their own guesses, and every brain teaser from trying all the cases. Then each test checks that the answer says the result.
 */
import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { cagr, effectiveRate, futureValue, growthFactor, yearsToDouble, yearsToReach } from '~/finance/tvm';
import { irrFrom, multipleFrom, RULES } from '~/finance/returns';
import { questions as pct } from '~/content/questions/math/pct';
import { questions as mult } from '~/content/questions/math/mult';
import { questions as growth } from '~/content/questions/math/cagr';
import { questions as est } from '~/content/questions/math/est';
import { questions as teasers } from '~/content/questions/math/teasers';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...pct, ...mult, ...growth, ...est, ...teasers];
const find = (id: string): Question => all.find((q) => q.id === id)!;
const round = (v: number, d = 0): number => Math.round(v * 10 ** d) / 10 ** d;
/** To the nearest so many: near(233_280, 10_000) is 230,000. */
const near = (v: number, step: number): number => Math.round(v / step) * step;
const comma = (v: number, d = 0): string => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
/** 35.2 -> "$35.2 million" as it is said, "$35.2m" as it is written. */
const said = (v: number, d = 2): string => `$${comma(round(v, d), Number.isInteger(round(v, d)) ? 0 : Number.isInteger(round(v, d) * 10) ? 1 : d)} million`;
const m = (v: number, d = 2): string => said(v, d).replace(' million', 'm');
const p = (v: number, d = 0): string => `${round(v * 100, d)}%`;
/** The right option is the one with this in it, and no wrong option has it. */
const right = (id: string, words: string): void => {
  const o = find(id).options!;
  expect(o.filter((x) => x.text.includes(words)).map((x) => Boolean(x.correct)), `${id}: "${words}" should be in the right option only`).toEqual([true]);
};

describe('math, as it shows on the page', () => {
  it('no answer opens with a number and a period, which would turn into a numbered list that starts at 1', () => {
    for (const q of all) for (const s of [q.short, q.full, q.trap ?? '', ...(q.follow ?? []).map((f) => f.answer), ...(q.options ?? []).flatMap((o) => [o.text, o.why ?? ''])]) expect(s, q.id).not.toMatch(/^\d+\. /);
  });
});

describe('math.pct', () => {
  it('01: interest in pieces', () => {
    const debt = 640, interest = debt * 0.055;
    expect(debt * 0.05 + debt * 0.005).toBeCloseTo(interest, 10);
    says(all, 'math.pct-01', {
      short: [said(interest), `10% of 640 is ${debt / 10}`, `5% is ${debt / 20}`, `a tenth of that, ${round(debt / 200, 1)}`, `6% would be a bit over ${Math.floor(debt * 0.06)}`],
      full: [`10% | ${m(debt / 10)}`, `| ${m(debt / 20)}`, `| ${m(debt / 200)}`, `5.5% | ${m(interest)}`, `which is ${0.16 * 25}`],
      follow: [said(interest * 0.75), `A quarter of 35.2 is ${round(interest / 4, 1)}`, `Another ${said(debt * 0.005)} a year, so ${said(debt * 0.06)}`],
      options: [said(debt * 0.05 + 1.2), said(debt * 0.06)], trap: [`10% is ${m(debt / 10)}`],
    });
    expect(0.16 * 25).toBe(0.25 * 16); right('math.pct-01', '$35.2 million');
  });
  it('02: growth, forward and back', () => {
    says(all, 'math.pct-02', {
      short: [p(12 / 80), `I’d have said ${p(12 / 92)}`, '10% of 80 is 8, and 5% is 4'], full: [`$80m | $92m | ${p(92 / 80 - 1)}`, `$92m | $80m | (${p(1 - 80 / 92)})`, `= ${m(46 / 1.15)}`, `gives ${m(46 * 0.85)}`],
      follow: [said(46 / 1.15), String(round(46 * 0.85, 1)), said(92 * 1.15), `15% of 92 is ${round(92 * 0.15, 1)}`], options: [p(12 / 92), p(80 / 92)],
    });
    right('math.pct-02', '15%');
  });
  it('03: getting back to where it was', () => {
    const back = (fall: number): number => fall / (1 - fall), full = partOf(find('math.pct-03'), 'full');
    for (const fall of [0.1, 0.2, 0.25, 0.5, 0.9]) { expect((1 - fall) * (1 + back(fall))).toBeCloseTo(1, 12); expect(full).toContain(`${p(fall)} | ${p(back(fall))}`); }
    expect(full).toContain('33% | 50%'); expect(back(1 / 3)).toBeCloseTo(0.5, 12);
    says(all, 'math.pct-03', { short: [p(back(0.2)), `A fall of 10% needs about ${p(back(0.1))}`, `A fall of 50% needs ${p(back(0.5))}`], follow: [`Down ${p(1 - 1.2 * 0.8)}`, `Four years at 5% makes about ${p(1.05 ** 4 - 1)}`] });
    const years = yearsToReach(1.25, 0.05);
    expect(years).toBeGreaterThan(4.5); expect(years).toBeLessThan(5); // "almost five years"
    says(all, 'math.pct-03', { options: [`only $${80 * 0.2}, so you would be at $${80 * 1.2}`, `takes $80 to $${80 * 1.4}`] });
    right('math.pct-03', '25%');
  });
  it('04: sales and margin together', () => {
    const change = 1.1 * (0.25 / 0.2);
    expect(110 * 0.25 / (100 * 0.2)).toBeCloseTo(change, 12);
    says(all, 'math.pct-04', { short: [p(change - 1, 1), '110', String(110 * 0.25), '1.25 times 1.1 is 1.375'], full: [`${m(20)} | ${m(27.5)} | 1.375x`, '20% | 25% | 1.25x'], follow: ['from 20 to 25', `only take it from 20 to ${110 * 0.2}`, `18% of 110 is ${round(110 * 0.18, 1)}`, 'EBITDA falls 1%'] });
    expect(1 - (110 * 0.18) / 20).toBeCloseTo(0.01, 12); right('math.pct-04', '37.5%');
  });
  it('05: points and percent', () => {
    says(all, 'math.pct-05', { short: ['two percentage points', p(0.12 / 0.1 - 1), `${said(500 * 0.02)} more`], full: [`10% | 12% | 2 points | ${p(0.2)}`, `A quarter of a point | ${p(0.0525 / 0.05 - 1)}`, `Down 10 points | Down ${p(1 - 0.3 / 0.4)}`, `two points is ${m(500 * 0.02)}`, `from 10% to 10.2%, is ${m(500 * 0.002)}`], follow: [`${(0.02 * 10_000).toFixed(0)} basis points`, `from ${said(200 * 0.05)} to ${said(200 * 0.0525)}`] });
    right('math.pct-05', '2 percentage points');
  });
  it('06: a quarter of a point on $400m', () => {
    says(all, 'math.pct-06', { short: [said(400 * 0.0025), `$${comma(400e6 * 0.0025 * 0.75)}`], full: [`= ${m(400 * 0.0025)}`, `$${comma(100e6 * 0.0001)} a year`, `more than ${m(400 * 0.05)} a year`], follow: [`$${comma(100e6 * 0.0001)} a year`, `It’s ${p(1 / 50)} of EBITDA`], options: ['$1 million', `1% is ${m(4)}`] });
    expect(4 * 25).toBe(100); expect(400 * 0.025).toBe(10); right('math.pct-06', '$1 million');
  });
  it('07: margin and markup', () => {
    const marginOf = (markup: number): number => markup / (1 + markup), full = partOf(find('math.pct-07'), 'full');
    for (const [k, g] of [[0.25, 0.2], [1 / 3, 0.25], [0.5, 1 / 3], [1, 0.5]]) { expect(marginOf(k)).toBeCloseTo(g, 12); expect(full).toContain(`${p(k)} | ${p(g)}`); }
    says(all, 'math.pct-07', { short: [`margin is ${p(20 / 80)}`, `markup is ${p(20 / 60)}`], full: [`gross profit is ${m(9 / 3)}`, `you have ${m(9 * 0.5)}`], follow: [`$${60 / 0.6}`, `gives $${60 * 1.4}`, `only a ${p(24 / 84)} margin`, '$100 sells for $150'] });
    right('math.pct-07', 'The margin is 25%, and the markup is 33%');
  });
  it('08: two parts growing at different speeds', () => {
    let slow = 75, fast = 25; const rates: number[] = [], share: number[] = [];
    for (let y = 0; y < 10; y++) { const was = slow + fast; share.push(fast / was); slow *= 1.04; fast *= 1.2; rates.push((slow + fast) / was - 1); }
    expect(rates[0]).toBeCloseTo(0.08, 12);
    expect(rates[9]).toBeGreaterThan(0.125); expect(rates[9]).toBeLessThan(0.13); // "almost 13% a year" by the tenth year
    says(all, 'math.pct-08', { short: [p(rates[0]), `about ${p(rates[1], 1)} in the second year`], full: [`${m(75)} becomes ${m(78)}`, `${m(25)} becomes ${m(30)}`, `almost ${p(share[1])}`], follow: [`About ${p(rates[1], 1)}`, '30 out of 108', `${p(0.75 * 0.3 + 0.25 * 0.1)}. Three quarters of 30 is 22.5, and a quarter of 10 is 2.5`], options: [p(0.75 * 0.2 + 0.25 * 0.04), '24%'] });
    right('math.pct-08', '8%');
  });
});

describe('math.mult', () => {
  it('01: 7.5 times $42m', () => {
    const full = partOf(find('math.mult-01'), 'full'), ev = 42 * 7.5;
    for (const [x, how] of [[5, 'Ten times, then half'], [7.5, 'Ten times, less a quarter'], [9, 'Ten times, less one'], [11, 'Ten times, plus one'], [12.5, 'A hundred times, then an eighth']] as const) expect(full).toContain(`${x} | ${how} | ${m(42 * x)}`);
    says(all, 'math.mult-01', { short: [said(ev), `7 times 42 is ${7 * 42}`, `half of 42 is ${42 / 2}`, `ten times is ${420}`, said(ev - 90)], follow: [said(42 * 8), `$${(ev - 90) / 25}`], options: [said(7 * 42), said(8 * 42)] });
    right('math.mult-01', '$315 million');
  });
  it('02: 45 into 340', () => {
    says(all, 'math.mult-02', { short: [`About ${round(340 / 45, 1)} times`, `which is ${45 * 7}`, `leaves ${340 - 315}`, `Eight times would be ${8 * 45}`], full: [String(45 * 7.5), '680 over 90', String(round(340 / 45, 2))], follow: [`${340 / 40} times`, `About ${round(340 / 250, 1)} times`, String(90 / 250)], trap: [p(45 / 340)] });
    expect(680 / 90).toBeCloseTo(340 / 45, 12); expect(45 * 6.8).toBeCloseTo(306, 10); right('math.mult-02', '7.6 times');
  });
  it('03: around a round number', () => {
    const full = partOf(find('math.mult-03'), 'full');
    for (const [a, b, mid] of [[19, 21, 20], [17, 23, 20], [48, 52, 50], [95, 105, 100]]) { expect(mid ** 2 - (b - mid) ** 2).toBe(a * b); expect(full).toContain(`${a} × ${b} | ${mid} | ${comma(mid ** 2)} less ${(b - mid) ** 2} is ${comma(a * b)}`); }
    says(all, 'math.mult-03', { short: [`It’s ${17 * 23}`, `which is ${17 * 20}`, `which is ${17 * 3}`], full: [`which is ${29 * 14}`], follow: [comma(48 * 25), `It’s ${29 * 14}. Thirty 14s are ${30 * 14}`] });
  });
  it('04: roughly 387 times 52', () => {
    const exact = 387 * 52, off = (guess: number): number => guess / exact - 1;
    expect(Math.abs(off(20_000))).toBeLessThan(0.01);
    expect(400 / 387 - 1).toBeCloseTo(0.03, 2); expect(1 - 50 / 52).toBeCloseTo(0.04, 2);
    says(all, 'math.mult-04', { short: ['About 20,000'], full: [`400 × 55 | ${comma(400 * 55)} | ${p(off(22_000))} too high`, `380 × 50 | ${comma(380 * 50)} | ${p(-off(19_000))} too low`, `exact answer is ${comma(exact)}`, 'about $20m a year'], follow: [comma(exact), `400s are ${comma(400 * 52)}`, `13 times 52 is ${13 * 52}`], options: [comma(400 * 40), comma(500 * 50)] });
    right('math.mult-04', '20,000');
  });
  it('05: a year of barrels', () => {
    const day = 12_000 * 65, year = (day * 365) / 1e6;
    says(all, 'math.mult-05', {
      short: [`about $${round(year / 5) * 5} million`.replace('about', 'About'), `$${comma(day)} a day`, comma(800 * 365), `about ${comma(near(20 * 365, 1_000))}`], full: [`= $${comma(day)}`, `× 365 = ${m(year, 1)}`, `$${comma(365_000)} a year for each 1,000`, `about ${m((12_000 * 365) / 1e6, 1)} for each dollar`],
      follow: [`About $${Math.round(285 * 0.8)} million`, `A fifth of 285 is ${285 / 5}`, `about $${round((12_000 * 365 * 5) / 1e6)} million off`], trap: [`${round((12_000 * 365) / 1e6, 1)} million barrels a year`], options: ['$780,000 a day for 1,000 days', `About ${said((65_000 * 365) / 1e6, 0)}`],
    });
    expect((65_000 * 365) / 1e6).toBeCloseTo(23.7, 1); right('math.mult-05', '$285 million');
  });
  it('06: the gap between two multiples', () => {
    const full = partOf(find('math.mult-06'), 'full');
    for (const x of [8, 8.5, 9, 9.5]) expect(full).toContain(`${x.toFixed(1)}x | ${m(60 * x)}`);
    says(all, 'math.mult-06', { short: [said(1.5 * 60), said(8 * 60).replace(' million', ' million against'), said(9.5 * 60), said((480 + 570) / 2)], full: [`8 times becomes ${m(8 * 64)}`], follow: [said(55 * 9.5), `lost ${said(570 - 522.5)}`, `${525 / 60} times`] });
  });
  it('07: a multiple upside down', () => {
    const full = partOf(find('math.mult-07'), 'full');
    for (const x of [5, 8, 10, 12, 14, 20, 25]) expect(full).toContain(`${x}x | ${p(1 / x, 1)}`);
    says(all, 'math.mult-07', { short: ['About 7%', p(1 / 14, 1), `a ${p(1 / 25)} yield`], follow: [`${1 / 0.04} times`, `5% is ${1 / 0.05} times`] });
    expect(1 / 0.14).toBeCloseTo(7, 0); right('math.mult-07', 'About 7%');
  });
  it('08: a number that cannot be right', () => {
    const is = 8.4 * 71, share = (ev: number): number => (ev - 96) / 50;
    says(all, 'math.mult-08', { ask: ['$496 million'], short: [`already ${8 * 70}`, `about $${Math.floor(is)} million`], full: [`8 × 70 = ${8 * 70}`, `9 × 71 = ${9 * 71}`, `8 × 71 is ${8 * 71}`, `0.4 × 71 is ${round(0.4 * 71, 1)}`, m(is, 1), `about $${round(share(is))}`, `it is worth $${share(496)}`], follow: [String(round(is, 1))], options: [`7 times 70 is ${7 * 70}`] });
    expect(1 - share(496) / share(is)).toBeCloseTo(0.2, 2); right('math.mult-08', 'No.');
  });
});

describe('math.cagr', () => {
  it('01: the rule of 72, next to the truth', () => {
    const full = partOf(find('math.cagr-01'), 'full');
    for (const g of [0.04, 0.06, 0.08, 0.12, 0.24]) { const { quick, exact } = yearsToDouble(g); expect(full).toContain(`${p(g)} | ${round(quick)} years | ${exact.toFixed(1)} years`); }
    expect(irrFrom(2, 8)).toBeCloseTo(0.09, 2);
    says(all, 'math.cagr-01', { short: ['About 9%', '72 over 8 is 9', 'about twelve years'], full: [`${round(growthFactor(0.125, 8), 1)} times as big`], follow: [`the truth is ${p(irrFrom(2, 3))}`, 'Four times'] });
    expect(yearsToReach(2, 0.125)).toBeCloseTo(6, 0); expect(yearsToReach(2, 0.16)).toBeLessThan(5); expect(growthFactor(irrFrom(2, 8), 16)).toBeCloseTo(4, 10);
    for (const g of [0.16, 0.2, 0.3]) expect(0.72 / yearsToReach(2, g)).toBeLessThan(g); // the rule runs low when growth is fast
    right('math.cagr-01', '9%');
  });
  it('02: 1.6 times in five years', () => {
    const full = partOf(find('math.cagr-02'), 'full'), g = cagr(100, 160, 5);
    for (const r of [0.05, 0.1, 0.15, 0.2, 0.25]) expect(full).toContain(`${p(r)} | ${multipleFrom(r, 5).toFixed(2)}x`);
    expect(g).toBeLessThan(0.1); expect(g).toBeGreaterThan(0.095);
    says(all, 'math.cagr-02', { short: ['Just under 10%', '60 over five is 12', `about ${multipleFrom(0.1, 5).toFixed(2)} times`], full: [`= ${p(g, 1)}`, `growing ${p(cagr(100, 160, 6), 1)}`], follow: [`About ${p(cagr(100, 160, 3))}`], options: [`would make ${multipleFrom(0.12, 5).toFixed(2)} times`, `About ${p(cagr(100, 160, 6))}`] });
    expect([2021, 2022, 2023, 2024, 2025, 2026]).toHaveLength(6); expect(2026 - 2021).toBe(5); right('math.cagr-02', 'Just under 10%');
  });
  it('03: 72, 114 and 144', () => {
    const full = partOf(find('math.cagr-03'), 'full');
    for (const r of RULES) expect(full).toContain(`${r.multiple} times | ${r.number} | ${r.number / 10}% | ${p(irrFrom(r.multiple, 10), 1)}`);
    says(all, 'math.cagr-03', { short: ['Between 11% and 12%', '11.4%'], full: [`is ${114 / 5}% by the rule, and ${p(irrFrom(3, 5), 1)} in truth`], follow: [`About ${p(irrFrom(10, 10))}`, `That’s ${p(irrFrom(2, 6))}, against ${p(irrFrom(3, 10), 1)}`] });
    expect(irrFrom(3, 10)).toBeGreaterThan(0.11); expect(irrFrom(3, 10)).toBeLessThan(0.12);
    expect(10 / Math.log2(3)).toBeCloseTo(6.3, 1); expect(72 / 6.3).toBeCloseTo(11.4, 1); expect(growthFactor(0.2, 10)).toBeGreaterThan(6);
    for (const r of RULES) for (const n of [3, 5]) expect(r.number / 100 / n).toBeLessThan(irrFrom(r.multiple, n)); // they run low
  });
  it('04: averages that hide a loss', () => {
    const full = partOf(find('math.cagr-04'), 'full'), end = (rs: number[]): number => rs.reduce((a, r) => a * (1 + r), 100);
    const words = (r: number): string => `${r > 0 ? 'Up' : 'Down'} ${p(Math.abs(r))}`;
    for (const rs of [[0.1, 0.1], [0.3, -0.1], [0.6, -0.4]]) {
      expect((rs[0] + rs[1]) / 2).toBeCloseTo(0.1, 12);
      const yearly = cagr(100, end(rs), 2);
      expect(full).toContain(`${words(rs[0])} | ${words(rs[1])} | $${round(end(rs))} | ${yearly < 0 ? `(${(-yearly * 100).toFixed(1)}%)` : `${(yearly * 100).toFixed(1)}%`}`);
    }
    expect(end([0.5, -0.5])).toBe(75); expect(end([-0.5, 0.5])).toBe(75); expect(end([1, -0.5])).toBe(100);
    says(all, 'math.cagr-04', { short: ['$75', `about ${p(-cagr(100, 75, 2))} a year, down`, 'lost a quarter'], full: ['investors are down $4'], follow: ['Nothing. $100 went to $200 and back to $100'], options: [`a loss of about ${p(-cagr(100, 75, 2))} a year`] });
    right('math.cagr-04', 'lost a quarter');
  });
  it('05: $10,000 for 36 years', () => {
    const end = futureValue(10_000, 0.08, 36), full = partOf(find('math.cagr-05'), 'full');
    for (let k = 0; k <= 4; k++) { expect(futureValue(10_000, 0.08, 9 * k) / (10_000 * 2 ** k)).toBeCloseTo(1, 2); expect(full).toContain(`${22 + 9 * k} | $${comma(10_000 * 2 ** k)}`); }
    says(all, 'math.cagr-05', {
      short: ['About $160,000', 'half of it comes in the last nine years'], full: [`$${comma(end)}`, `$${comma(800 * 36)}`, `about $${comma(round(end / growthFactor(0.03, 36), -3))} buys today`.replace('about', '').trim(), 'more than five times'], trap: [`$${comma(10_000 + 800 * 36)}`],
      follow: [`About $${comma(round(futureValue(10_000, 0.1, 36), -4))}`, '$320,000', `about $${comma(round(futureValue(10_000, 0.07, 36), -3))}`, `costs me $${comma(round(end - futureValue(10_000, 0.07, 36), -3))} or so`],
    });
    expect(160_000 - end).toBeCloseTo(300, -2); expect(yearsToReach(2, 0.03)).toBeCloseTo(24, -0.5); expect(growthFactor(0.03, 36)).toBeCloseTo(2.9, 1);
    expect(futureValue(10_000, 0.1, 36) / end).toBeGreaterThan(1.9); expect(1 - futureValue(10_000, 0.07, 36) / end).toBeGreaterThan(0.25); expect((10_000 + 28_800) / end).toBeLessThan(0.25);
    right('math.cagr-05', '$160,000');
  });
  it('06: 10% a month', () => {
    const full = partOf(find('math.cagr-06'), 'full'), year = (g: number): number => 1 + effectiveRate(g * 12, 12);
    for (const g of [0.01, 0.05, 0.1]) expect(full).toContain(`${p(g)} | ${year(g).toFixed(2)}x | ${p(year(g) - 1)}`);
    says(all, 'math.cagr-06', { short: ['about seven months', `about ${round(year(0.1), 1)} times`, 'a bit over 200%', '120%'], full: [`about $${round((50_000 * 1.1 ** 60) / 1e6)}m a month`], follow: ['Nearly ten times', '3.14 times 3.14 is a bit under 10'], options: [`about ${round(yearsToReach(12, 0.1))} months`] });
    expect(yearsToReach(2, 0.1)).toBeCloseTo(7.3, 1); expect(year(0.1) ** 2).toBeGreaterThan(9.5); expect(year(0.1) ** 2).toBeLessThan(10); expect(year(0.1) - 1 - 1.2).toBeGreaterThan(0.9); expect(200 / 2000).toBe(0.1);
    right('math.cagr-06', 'triples');
  });
  it('07: a forecast against its own past', () => {
    const full = partOf(find('math.cagr-07'), 'full'), need = cagr(20, 50, 5), past = futureValue(20, 0.06, 5), second = futureValue(20, 0.06, 2), rest = cagr(second, 50, 3);
    for (const [g, name] of [[0.06, '6%, as in the past'], [0.1, '10%'], [need, `${p(need, 1)}, their forecast`]] as const) expect(full).toContain(`${name} | $${futureValue(20, g, 5).toFixed(1)}m`);
    expect(need / 0.06).toBeGreaterThan(3); expect(rest).toBeGreaterThan(0.3); expect(rest).toBeLessThan(0.31);
    says(all, 'math.cagr-07', { short: [`about ${p(need)} a year`, `about ${said(round(past))}`, `${said(round(50 - past)).replace(' million', ' million of that')}`], full: [`to ${m(second, 1)}`, 'more than 30% a year', 'about 1.3 times'], follow: [`it’s at ${said(second, 1)}`, 'more than 30% a year'], points: ['about 20% a year', `the $${round(past)}m`] });
    expect(150 / 5).toBe(30); // the wrong answer in the trap
  });
});

describe('math.est', () => {
  it('01: the coffee shop', () => {
    const year = (busy: number, slow: number, spend: number): number => (3 * busy + 9 * slow) * spend * 360, base = year(60, 20, 7);
    says(all, 'math.est-01', { short: ['Around $900,000', 'about $2,500 a day'], full: ['3 hours × 60 people | 180', '9 hours × 20 people | 180', 'Customers a day | 360', `At $7 each | $${comma(360 * 7)}`, `Over 360 days | $${comma(base)}`, `about $${comma(round(year(60, 10, 7), -4))}`], follow: ['36 hours of pay', `about $${comma(near(36 * 18 * 360, 10_000))} a year`] });
    // The ends of the range are guesses a person could defend: half the slow trade at $6, and a third more people.
    expect(round(year(60, 10, 6), -5)).toBe(600_000); expect(near(480 * 7 * 360, 100_000)).toBe(1_200_000);
  });
  it('02: gas stations, against three counts of the real thing', () => {
    const cars = 30 * 0.8, fills = cars / 8, stations = (perDay: number): number => (fills * 1e6) / perDay;
    says(all, 'math.est-02', { short: [`About ${comma(stations(250))}`, `${cars} million cars`, 'three million fill-ups a day'], full: ['Cars and pickups, four for every five people | 24 million', '| 3 million', `Stations | ${comma(stations(250))}`, `the answer is ${comma(stations(200))}, and with 400 it is ${comma(stations(400))}`], options: [`every ${comma(30e6 / 1200)} people`, `about ${(250 * 0.8) / 8} cars a day`] });
    // Looked up: people (Census, July 2025), cars and light trucks (TxDMV, August 2026), fuel facilities up for renewal (TDLR, fiscal 2025), convenience stores (NACS, end of 2025).
    const real = { people: 31.709821, cars: (16_335_028 + 6_610_575) / 1e6, licensed: 12_804, stores: 16_504, sellFuel: 0.807, houston: 7.9 };
    says(all, 'math.est-02', { full: [`${round(real.people, 1)} million people`, `about ${round(real.cars)} million cars and light trucks`, `about ${comma(near(real.licensed, 100))} places`, `about ${comma(near(real.stores, 100))} convenience stores`, `about ${comma(near(real.stores * real.sellFuel, 1_000))}`], follow: ['about a quarter of the state', `I’d say ${comma(stations(250) / 4)}`] });
    expect(real.houston / real.people).toBeCloseTo(0.25, 2);
    for (const count of [real.licensed, real.stores * real.sellFuel]) { expect(stations(250) / count).toBeGreaterThan(0.85); expect(stations(250) / count).toBeLessThan(1.15); }
    right('math.est-02', '12,000');
  });
  it('03: tennis balls', () => {
    const room = 20 * 15 * 9, perFoot = 4.5 ** 3;
    expect(12 / 2.7).toBeLessThan(4.5); expect(12 / 2.57).toBeGreaterThan(4.5); // the official sizes, in inches
    const poured = (0.64 * room * 12 ** 3) / ((4 / 3) * Math.PI * (12 / 4.5 / 2) ** 3); // the same ball as in the neat rows: 4.5 to a foot
    says(all, 'math.est-03', { short: ['About 250,000', `${comma(room)} cubic feet`, 'about 90', `about ${comma(near(room * 90, 10_000))}`], full: [`20 × 15 × 9 = ${comma(room)}`, `4.5 × 4.5 × 4.5 = ${round(perFoot)}`, `about ${comma(round(room * round(perFoot), -3))}`, `about ${comma(round(poured / 5000) * 5000)}`], follow: ['Eight times', 'about two million'], options: ['About 36,000', `About ${comma(room)}`, 'more than 9,000 in a cubic foot'] });
    expect(room * perFoot * 8).toBeCloseTo(2e6, -5); expect(room * 13.5).toBeCloseTo(36_450, 6); expect(25e6 / room).toBeGreaterThan(9000); right('math.est-03', '250,000');
  });
  it('04: what a dentist keeps', () => {
    const takes = 25 * 180 * 200, keeps = takes / 4;
    says(all, 'math.est-04', { short: [`about $${comma(keeps)}`, `$${comma(25 * 180)} a day`, `$${comma(takes)}`], full: [`25 visits × $180 | $${comma(25 * 180)} a day`, `| $${comma(takes)}`, `($${comma(takes - keeps)})`, `Left for the owner | $${comma(keeps)}`], follow: [`about $${comma(keeps - 175_000)}`] });
    // Looked up: ADA survey (owners billed $965,660 in 2025; in 2023 owners kept $228,220 and employees $177,110) and BLS, May 2025 (median $176,110, a tenth under $89,100, a tenth over $337,210).
    says(all, 'math.est-04', { full: [`about $${comma(near(965_660, 1_000))}`, `about $${comma(near(228_220, 1_000))}`, `about $${comma(near(177_110, 1_000))}`, `about $${comma(near(176_110, 1_000))}`, 'under $90,000', `more than $${comma(near(337_210, 1_000))}`] });
    expect(89_100).toBeLessThan(90_000); expect(228_220 / 965_660).toBeCloseTo(0.24, 2); expect(keeps / 228_220).toBeCloseTo(1, 1);
  });
  it('05: software for dental offices', () => {
    const dentists = 205_088, offices = near(dentists / 1.5, 10_000) === 140_000 ? 135_000 : 0, year = 500 * 12, whole = (offices * year) / 1e6;
    expect(dentists / 1.5 / offices).toBeCloseTo(1, 1); expect(offices / 136_000).toBeCloseTo(1, 1); // the guess, against the Census count for 2023
    says(all, 'math.est-05', { short: ['About $800 million a year', 'about 135,000', `$${comma(year)} a year`, said(whole), `about $${near(whole / 10, 10)} million`], full: [`| About ${m(whole)}`, `| About ${m(whole / 10, 0)}`, `$${round((205_000 * year) / 1e9, 1)}bn`, comma(dentists)], follow: [`about ${comma(offices / 100)} offices`, 'four and a half years'], options: ['About $100m', 'About $1.2bn', `About ${m(whole)}`] });
    expect(offices / 100 / (5 * 5) / 12).toBeCloseTo(4.5, 10); expect((205_000 * year) / 1e6 / whole).toBeCloseTo(1.5, 1); expect((200_000 * 500) / 1e6).toBe(100); right('math.est-05', '$810m');
  });
  it('06: school buses', () => {
    const riders = 50 * 0.4, buses = (riders * 1e6) / 45, sold = (life: number): number => 450_000 / life;
    expect(near(buses, 10_000)).toBe(440_000); expect(buses / 450_000).toBeCloseTo(1, 1);
    says(all, 'math.est-06', { short: ['Around 35,000', 'so 20 million', 'about 450,000 buses'], full: ['Kids on a bus, at 40% | 20 million', '| About 450,000', '| About 35,000'], follow: [`about ${comma(round(sold(16), -3))} a year`, 'Nearly a fifth'] });
    expect(round(sold(13) / 5000) * 5000).toBe(35_000); expect(1 - sold(16) / sold(13)).toBeGreaterThan(0.18); expect(1 - sold(16) / sold(13)).toBeLessThan(0.2);
    // Looked up: NCES, fall 2022, and School Bus Fleet for 2024-25 and for sales in the US and Canada in 2025.
    says(all, 'math.est-06', { full: ['49.6 million', `${round(20_346_165 / 1e6, 1)} million riders`, `about ${comma(near(483_041, 1_000))} yellow buses`, `about ${comma(near(41_041, 1_000))}`] });
  });
  it('07: a 737, by the seat', () => {
    const seats = 160, fuel = 4 * 800 * 6.7, total = seats * (550 + 220 + 130), empty = 91_300;
    expect(near(fuel / seats, 10)).toBe(130); expect(46_062 / 6_875).toBeCloseTo(6.7, 2); // Boeing gives full tanks in pounds and in gallons
    says(all, 'math.est-07', { short: ['About 150,000 pounds', '900 pounds a seat', comma(total)], full: ['Together | 900', `${comma(total)} pounds, or ${total / 2000} tons`, `about ${comma(near(fuel, 1_000))} pounds`, comma(empty), `${round(empty / seats)} for each`, '174,200', `about ${comma(near(empty + seats * 220 + fuel, 1_000))}`], follow: [comma(seats * (450 + 350)), comma(seats * (650 + 350))] });
    expect(empty + seats * 220 + fuel).toBeLessThan(174_200); expect(46_062).toBeGreaterThan(seats * 220);
  });
  it('08: an airline’s fuel, against a real one', () => {
    const day = 800 * 10 * 800, year = (day * 365) / 1e9, bill = year * 2.5, real = { gallons: 2.169, paid: 5.24, price: 2.41, planes: 803, costs: 27.635 }, now = { price: 3.92 }; // third quarter of 2026
    expect(year * 4).toBeGreaterThan(9);
    says(all, 'math.est-08', { short: ['Close to $6 billion', '8,000 gallons a day', `${day / 1e6} million a day`, `about ${round(year, 1)} billion`, `about $${round(bill, 1)} billion`, `about $${round(bill / 0.2 / 10) * 10} billion in all`], full: [`paid $${now.price}, and at that price our guess would be about $${round(year * now.price, 1)}bn`, 'One plane, one day | 8,000 gallons', `${day / 1e6}m gallons`, `| ${round(year, 1)}bn gallons`, `| $${round(bill, 1)}bn`], follow: [`About $${near(year * 0.1 * 1000, 10)} million`, '42 gallons', `about ${round((10 / 42) * 100)} cents`, `about $${round((round(year, 1) * 1000 * round(10 / 42, 2)) / 50) * 50} million`] });
    // Looked up: the airline’s own results for 2025, and its annual report for the price in 2023.
    expect(real.gallons * real.price).toBeCloseTo(real.paid, 1);
    says(all, 'math.est-08', { full: [`had ${real.planes} of them`, `${round(real.gallons, 2)}bn gallons`, `$${real.price} for each`, `$${real.paid}bn`, `${p(real.paid / real.costs)} of its operating costs`, `about ${p(bill / real.paid - 1)} too high`, `about $${round((2.89 - 2.41) * real.gallons)}bn a year`] });
    says(all, 'math.est-08', { options: [`Close to $${round((day * 2.5) / 1e6)}m`] });
    expect(round((800 * 800 * 365 * 2.5) / 1e6, -2)).toBe(600); expect(round((80_000 * 800 * 365 * 2.5) / 1e9, -1)).toBe(60); expect(6875).toBeLessThan(7000); right('math.est-08', 'Close to $6bn');
  });
});

/** The fewest weighings that always find the odd coin among `any` that could be heavy or light, `heavy` that could only be heavy, `light` that could only be light. Every way of loading the scale is tried. */
const memo = new Map<string, boolean>();
function sorts(any: number, heavy: number, light: number, good: number, left: number): boolean {
  if (any + heavy + light <= 1) return true;
  if (left === 0) return false;
  const key = [any, heavy, light, Math.min(good, 9), left].join(), known = memo.get(key);
  if (known !== undefined) return known;
  let ok = false;
  for (let a = 0; !ok && a <= any; a++) for (let b = 0; !ok && a + b <= any; b++) for (let c = 0; !ok && c <= heavy; c++) for (let d = 0; !ok && c + d <= heavy; d++) for (let e = 0; !ok && e <= light; e++) for (let f = 0; !ok && e + f <= light; f++) {
    const onLeft = a + c + e, onRight = b + d + f, all = any + heavy + light;
    if (onLeft + onRight === 0 || Math.abs(onLeft - onRight) > good) continue; // both sides hold the same number, made up with coins known to be good
    ok = sorts(any - a - b, heavy - c - d, light - e - f, good + onLeft + onRight, left - 1) // level: it is on the table
      && sorts(0, a + c, b + f, good + all - a - c - b - f, left - 1) // left goes down: heavy on the left, or light on the right
      && sorts(0, b + d, a + e, good + all - b - d - a - e, left - 1);
  }
  memo.set(key, ok);
  return ok;
}
const weighings = (any: number, heavy: number): number => { let n = 0; while (!sorts(any, heavy, 0, 0, n)) n++; return n; };

describe('math.teasers', () => {
  it('01: there at 30, back at 60', () => {
    for (let miles = 1; miles <= 500; miles++) expect((2 * miles) / (miles / 30 + miles / 60)).toBeCloseTo(40, 9);
    for (let back = 30; back <= 1e6; back *= 2) expect(120 / (60 / 30 + 60 / back)).toBeLessThan(60); // no speed is enough
    says(all, 'math.teasers-01', { short: ['40 miles an hour. Say', '120 miles in three hours'], full: ['Both | 120 | 3', '120 / 3 = 40', `${round(200 / (100 / 10 + 100 / 30))} times earnings`, '$3.33', `The middle would be ${(10 + 30) / 2}`], follow: [`it’s ${(30 + 60) / 2}`, '90 miles in two hours'] });
    right('math.teasers-01', '40 miles');
  });
  it('02: handshakes, counted one by one', () => {
    const shakes = (n: number): number => { let k = 0; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) k++; return k; };
    let total = 0; for (let k = 1; k <= 100; k++) total += k;
    expect(shakes(3)).toBe(3);
    says(all, 'math.teasers-02', { short: [`${shakes(10)} handshakes`, `that’s ${10 * 9}`], full: [`So ${shakes(10)}`, `has ${shakes(10)} of them`], follow: [`Ten more, so ${shakes(11)}`, comma(total), 'there are 50 pairs'] });
    expect(50 * 101).toBe(total); right('math.teasers-02', String(shakes(10)));
  });
  it('03: the hands of a clock, second by second', () => {
    const minute = (s: number): number => (s / 10) % 360, hour = (s: number): number => (s / 120) % 360; // degrees from the top, s seconds after twelve
    const gap = (s: number): number => { const d = Math.abs(minute(s) - hour(s)); return Math.min(d, 360 - d); }, at = (h: number, min: number): number => h * 3600 + min * 60;
    says(all, 'math.teasers-03', { short: ['Seven and a half degrees', 'a quarter of 30 is 7.5'], full: [`On the 3 | ${minute(at(3, 15))}`, `| ${hour(at(3, 15))}`, `Between them |  | ${gap(at(3, 15))}`], follow: [`${gap(at(9, 30))} degrees`, `at ${minute(at(9, 30))}`, `at ${hour(at(9, 30))}`, 'A little after 3:16', `about ${round(90 / 5.5, 1)} minutes`] });
    let s = at(3, 0); while (minute(s) < hour(s)) s++;
    expect(s).toBeGreaterThan(at(3, 16)); expect(s).toBeLessThan(at(3, 17)); right('math.teasers-03', '7.5 degrees');
  });
  it('04: two analysts, minute by minute', () => {
    const done = (late: number): number => { let sixths = 0, t = 0; for (; sixths < 6 * 60 - 1e-9; t++) sixths += 2 + (t >= late ? 1 : 0); return t; }; // the book is 360 pieces: two a minute, and one
    expect(done(0)).toBe(120); expect(done(60)).toBe(140);
    says(all, 'math.teasers-04', { short: ['Two hours', 'a third of it', 'a sixth'], full: ['Together | 1/2 | All of it', 'One does 20 pages an hour, and the other does 10', 'takes 40 pages, and the slow one takes 20', 'would need three hours'], follow: ['Two hours and twenty minutes after the start'] });
    expect([60 / 3, 60 / 6, 2 * 20, 2 * 10, 30 / 10]).toEqual([20, 10, 40, 20, 3]); right('math.teasers-04', 'Two hours');
  });
  it('05: a die, with every way of deciding when to stop', () => {
    const faces = [1, 2, 3, 4, 5, 6], plain = faces.reduce((a, b) => a + b) / 6;
    /** The best of all 64 sets of faces to keep, when rolling again is worth `again`. */
    const best = (again: number): { value: number; keep: number[] } => { let top = { value: 0, keep: [] as number[] }; for (let set = 0; set < 64; set++) { const keep = faces.filter((_, i) => set & (1 << i)), value = faces.reduce((a, f) => a + (keep.includes(f) ? f : again), 0) / 6; if (value > top.value + 1e-12) top = { value, keep }; } return top; };
    const two = best(plain), three = best(two.value);
    expect(two.keep).toEqual([4, 5, 6]); expect(three.keep).toEqual([5, 6]);
    says(all, 'math.teasers-05', { short: [`$${plain.toFixed(2)}`, 'add up to 21'], full: [`= $${plain.toFixed(2)}`, `| $${((4 + 5 + 6) / 3).toFixed(2)} on average`, `Both together |  | $${two.value.toFixed(2)}`, `worth ${(two.value - plain) * 100} cents`], follow: [`$${two.value.toFixed(2)}. I keep a 4, 5 or 6`, `About $${three.value.toFixed(2)}`, `beat $${two.value.toFixed(2)}`, `That’s $${((5 + 6) / 2).toFixed(2)} a third of the time`] });
    right('math.teasers-05', '$3.50');
  });
  it('06: every two cards', () => {
    let hands = 0, pair = 0, aces = 0, some = 0, suited = 0;
    for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) if (a !== b) { hands++; const [x, y] = [a % 13, b % 13]; if (x === y) pair++; if (x === 0 && y === 0) aces++; if (x === 0 || y === 0) some++; if (Math.floor(a / 13) === Math.floor(b / 13)) suited++; }
    expect(hands / pair).toBeCloseTo(17, 10); expect(hands / aces).toBeCloseTo(221, 9); expect(suited / hands).toBeCloseTo(0.25, 1);
    says(all, 'math.teasers-06', { short: ['One in seventeen', `about ${p(pair / hands)}`], full: [p(pair / hands, 1), '1 / 221'], follow: ['One in 221', `About ${p(some / hands)}`, `about ${p(1 - some / hands)}`], options: [`about ${p(4 / 52)}`, `about ${p(aces / hands, 1)}`] });
    expect(aces / hands).toBeLessThan(0.005); right('math.teasers-06', '1 in 17');
  });
  it('07: coins, with every way of loading the scale', () => {
    expect(weighings(0, 9)).toBe(2); expect(weighings(0, 10)).toBe(3); expect(weighings(0, 27)).toBe(3); expect(weighings(0, 28)).toBe(4); expect(weighings(0, 81)).toBe(4);
    expect(weighings(0, 4)).toBe(2); // four against four, and then two more
    expect(weighings(9, 0)).toBe(3); // when it could be heavier or lighter
    says(all, 'math.teasers-07', { short: ['Twice'], full: ['Two weighings can sort out nine coins, three can do 27, and four can do 81', 'it can take two more weighings'], follow: ['Three. The first weighing is nine against nine', 'Then it takes three'] });
    right('math.teasers-07', 'Two');
  });
  it('08: three boxes, every case', () => {
    /** The chance that staying wins, given that the box that was opened was empty. */
    const stay = (knows: boolean, boxes = 3): number => {
      let win = 0, seen = 0;
      for (let money = 0; money < boxes; money++) for (let pick = 0; pick < boxes; pick++) {
        // All but one of the other boxes get opened. `shut` is the one left alone.
        const others = Array.from({ length: boxes }, (_, i) => i).filter((i) => i !== pick), choices = others.filter((shut) => !knows || money === pick || shut === money);
        for (const shut of choices) { const chance = 1 / choices.length; if (others.some((i) => i !== shut && i === money)) continue; seen += chance; if (money === pick) win += chance; }
      }
      return win / seen;
    };
    expect(stay(true)).toBeCloseTo(1 / 3, 12); expect(stay(false)).toBeCloseTo(1 / 2, 12); expect(stay(true, 100)).toBeCloseTo(1 / 100, 12);
    says(all, 'math.teasers-08', { short: ['one time in three', 'two thirds', 'doubles my chances'], full: ['one time in a hundred', 'You open 98 empty ones'], follow: ['fifty-fifty', `Up to $${Math.floor(100 * (1 - 2 * stay(true)))}`] });
    right('math.teasers-08', 'two times in three');
  });
});
