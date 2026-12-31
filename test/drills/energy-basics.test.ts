/**
 * The first drills on oil and gas, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting and matching there is a key written by hand.
 * - `hand` holds answers worked out on paper from the question alone, one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import { gaveUp } from '~/drills/energy/_kit';
import { drills } from '~/drills/energy/basics';
import { asked, drillBook, grid, near, numbers, pick } from '../helpers/drillbook';

const { cases, same, sorted, matched, hand, everyDrill } = drillBook('energy', drills, gaveUp);
const GALLONS = 42, MCF = 6;

describe('who does what', () => {
  it('the four parts of the business', () => sorted('basics/who', 1, {
    up: [/^Leases land/, /^Sells crude for whatever/, /^Has to keep drilling/, /still has in the ground$/],
    mid: [/^Charges a fee/, /propane and butane out of raw gas/, /^Gathers gas/, /^Sells space in its pipe/],
    down: [/^Buys crude and sells/, /^Hopes that crude gets cheaper/, /^Owns gas stations/, /jet fuel and asphalt/],
    work: [/^Rents out drilling rigs/, /^Pumps water and sand/, /^Worries most about/, /drill bits and steel pipe/],
  }));
  it('who a lower price hurts', () => sorted('basics/who', 2, {
    hurt: [/fixed no prices in advance/, /lives on the royalty/, /owns part of forty wells/, /old wells that cost a lot/],
    same: [/fixed fee for each barrel/, /sold the next twelve months of its oil at a fixed price/, /under contract until next year/, /wind farm/],
    up: [/^An airline/, /^A refinery/, /^A trucking company/, /^A road builder/],
  }));
  it('regions', () => matched('basics/regions', 1, [
    [/West Texas and New Mexico/, 'Permian Basin'], [/North Dakota/, 'Bakken'], [/^South Texas/, 'Eagle Ford'], [/^The largest gas region/, 'Marcellus'],
    [/East Texas and Louisiana/, 'Haynesville'], [/Colorado/, 'DJ Basin'], [/western Oklahoma/, 'Anadarko Basin'], [/^Few wells/, 'The deep Gulf'],
  ]));
});

describe('a barrel, and who gets what of it', () => {
  it('oil and gas in one number', () => {
    same('basics/barrel', 1, (t) => { const [oily, oil, gas] = pick(t.prompt, /in boe\. (\d+%) of it is oil.*Oil sells for (\$[\d.]+) a barrel and gas for (\$[\d.]+) for each mcf/); return [gas * MCF, oily * oil + (1 - oily) * gas * MCF]; });
    same('basics/barrel', 2, (t) => {
      const [made, a, b, oil, gas] = pick(t.prompt, /each make ([\d,]+) boe a day\. .* (\d+%) of that is oil, and for the other (\d+%)\..*Oil sells for (\$[\d.]+) a barrel and gas for (\$[\d.]+) for each mcf/);
      expect(grid(t, /^Oil/)).toEqual([a, b].map((s) => Math.round(made * s)));
      const mcf = [a, b].map((s) => made * (1 - s) * MCF), sales = [a, b].map((s, i) => made * s * oil + mcf[i] * gas);
      return [...mcf, ...sales.map((x) => x / 1e6), ...sales.map((x) => x / made)];
    });
  });
  it('working interest and royalty', () => {
    same('basics/interest', 1, (t) => { const [mine, royalty] = pick(t.prompt, /hold (\d+%) of the working interest.* royalty of ([\d.]+%)/); return [mine - mine * royalty, mine]; });
    same('basics/interest', 2, (t) => {
      const [sales, bills, royalty, mine, other] = pick(t.prompt, /sells (\$[\d.]+m) of oil in a year and costs (\$[\d.]+m) to run\. .* royalty of (\d+%)\. You hold (\d+%) .* the other (\d+%)/), owner = sales * royalty, rest = sales - owner;
      near(mine + other, 1, t.prompt);
      return [owner, owner, rest * mine, (rest - bills) * mine, rest * other, (rest - bills) * other];
    });
    same('basics/interest', 3, (t) => {
      const [mine, cost, price, royalty, run] = pick(t.prompt, /hold (\d+%) .* well costs (\$[\d.]+m) to drill\. Oil sells for (\$[\d.]+), the royalty is (\d+%), and running the well costs (\$[\d.]+) for each/), left = price - price * royalty - run;
      return [left * mine, cost * mine, (cost * 1e6) / left];
    });
  });
  it('the first month of a well', () => same('basics/first-month', 2, (t) => {
    const [barrels, price, royalty, tax, run] = pick(t.prompt, /makes ([\d,]+) barrels, and oil sells for (\$[\d.]+)\. .* gets (\d+%) of the sales\. The state takes (\d+%) of .* costs (\$[\d.]+) for each barrel/), sales = (barrels * price) / 1e6, owner = sales * royalty, state = (sales - owner) * tax;
    return [sales, owner, state, sales - owner - state - (barrels * run) / 1e6];
  }));
});

describe('refineries, prices and rigs', () => {
  it('what a refinery keeps', () => {
    same('basics/crack', 1, (t) => { const [crude, gallon] = pick(t.prompt, /crude for (\$[\d.]+) a barrel and sells \w+ for (\$[\d.]+) a gallon/); return [gallon * GALLONS, gallon * GALLONS - crude]; });
    same('basics/crack', 2, (t) => { const [crude, gasoline, diesel] = pick(t.prompt, /^Crude costs (\$[\d.]+) a barrel\. Gasoline sells for (\$[\d.]+) a gallon and diesel for (\$[\d.]+)\. Use the 3-2-1/); return [gasoline * GALLONS, diesel * GALLONS, (GALLONS * (2 * gasoline + diesel)) / 3 - crude]; });
    same('basics/crack', 3, (t) => { const [can, does, margin, run] = pick(t.prompt, /can run ([\d,]+) barrels a day, and does (\d+%) of that\. It makes (\$[\d.]+) on each barrel before its running costs, which are (\$[\d.]+) a barrel/), day = can * does; return [day, margin - run, (day * (margin - run) * 365) / 1e6, (day * 365) / 1e6]; });
  });
  it('a lower price against the same costs', () => {
    same('basics/drop', 1, (t) => { const [price, cost, fall] = pick(t.prompt, /gets (\$[\d.]+) for a barrel\. It costs (\$[\d.]+) to produce.* Oil falls (\d+%)/); return [price - cost, price - price * fall - cost, (price * fall) / (price - cost)]; });
    same('basics/drop', 2, (t) => {
      const [price, low, high, fall] = pick(t.prompt, /sell oil for (\$[\d.]+) a barrel\. One spends (\$[\d.]+) on each barrel and the other (\$[\d.]+), .* Oil falls (\d+%)/), costs = [low, high], lost = price * fall;
      expect(grid(t, /^Cost/)).toEqual(costs);
      expect(low).toBeLessThan(high);
      return [...costs.map((c) => price - c), ...costs.map((c) => price - c - lost), ...costs.map((c) => lost / (price - c)), ...costs.map((c) => 1 - c / price)];
    });
  });
  it('rigs', () => {
    const read = (prompt: string): number[] => pick(prompt, /has (\d+) rigs at work .*, at (\$[\d,]+) a day each\. .* send (\d+) rigs back, .* its rate to (\$[\d,]+)\. A working rig costs (\$[\d,]+) a day/);
    same('basics/rigs', 2, (t) => { const [rigs, rate, back, next, cost] = read(t.prompt), then = rigs - back, a = (rigs * (rate - cost)) / 1e6, b = (then * (next - cost)) / 1e6; return [then, rate - cost, next - cost, a, b, (a - b) / a]; });
    same('basics/rigs', 3, (t) => { const [rigs, rate, back, next, cost] = read(t.prompt), a = rigs * (rate - cost); return [back / rigs, (rate - next) / (rate - cost), 1 - ((rigs - back) * (next - cost)) / a]; });
    for (const t of cases('basics/rigs', 3)) { const [rigs, rate, both] = asked(t); expect(rigs).not.toBeCloseTo(rate, 6); expect(both, 'less than the two added').toBeLessThan(rigs + rate); expect(numbers(t.prompt).length).toBeGreaterThan(4); }
  });
});

describe('worked out on paper', () => {
  hand('basics/who', 1, 0, ['Gathers gas from hundreds', 'Sells drill bits'], ['up', 'mid', 'down', 'up', 'down', 'work', 'mid', 'work']);
  hand('basics/who', 2, 0, ['from $75 to $56', 'A road builder'], ['up', 'hurt', 'same', 'same', 'up', 'hurt']);
  hand('basics/regions', 1, 0, ['under Pennsylvania', 'western Oklahoma'], ['Marcellus', 'Permian', 'Eagle Ford', 'Haynesville', 'Anadarko']);
  hand('basics/barrel', 1, 0, ['65% of it is oil', '$75 a barrel', '$3.50 for each mcf'], [21, 56.1]);
  hand('basics/barrel', 2, 0, ['30,000 boe a day', '80% of that is oil', 'the other 25%', '$75 a barrel', '$2.50 for each mcf'], [36_000, 135_000, 1.89, 0.9, 63, 30]);
  hand('basics/interest', 1, 0, ['You hold 20%', 'a royalty of 12.5%'], [0.175, 0.2]);
  hand('basics/interest', 2, 0, ['sells $14m', 'costs $2m to run', 'a royalty of 25%', 'You hold 60%'], [3.5, 3.5, 6.3, 5.1, 4.2, 3.4]);
  hand('basics/interest', 3, 0, ['You hold 80%', 'costs $8m to drill', 'sells for $60', 'royalty is 25%', 'costs $13 for each barrel'], [25.6, 6.4, 250_000]);
  hand('basics/crack', 1, 0, ['crude for $62', '$2.30 a gallon'], [96.6, 34.6]);
  hand('basics/crack', 2, 0, ['Crude costs $56', '$1.70 a gallon', 'diesel for $2.45'], [71.4, 102.9, 25.9]);
  hand('basics/crack', 3, 0, ['300,000 barrels a day', '80% of that', 'makes $30', 'are $9 a barrel'], [240_000, 21, 1839.6, 87.6]);
  hand('basics/drop', 1, 0, ['gets $90', 'costs $36', 'Oil falls 15%'], [54, 40.5, 0.25]);
  hand('basics/drop', 2, 0, ['oil for $60', 'spends $24', 'the other $45', 'Oil falls 15%'], [36, 15, 27, 6, 0.25, 0.6, 0.6, 0.25]);
  hand('basics/rigs', 2, 0, ['150 rigs', '$26,000 a day', 'send 60 rigs back', 'its rate to $21,000', 'costs $16,000 a day'], [90, 10_000, 5000, 1.5, 0.45, 0.7]);
  hand('basics/rigs', 3, 0, ['100 rigs', '$30,000 a day', 'send 40 rigs back', 'its rate to $26,000', 'costs $14,000 a day'], [0.4, 0.25, 0.55]);
  hand('basics/first-month', 2, 0, ['30,000 barrels', 'sells for $80', 'gets 20%', 'takes 5%', 'costs $6 for each barrel'], [2.4, 0.48, 0.096, 1.644]);
});

everyDrill();
