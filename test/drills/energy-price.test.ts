/**
 * Drills on the price of oil and gas and on hedges, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting there is a key written by hand.
 * - `hand` holds answers worked out on paper from the question alone, at least one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '~/core/exercise';
import { gaveUp } from '~/drills/energy/_kit';
import { drills } from '~/drills/energy/price';
import { asked, drillBook, grid, numbers, pick } from '../helpers/drillbook';

const { cases, same, sorted, hand, everyDrill } = drillBook('energy', drills, gaveUp);
const between = (low: number, x: number, high: number): number => (x < low ? low : x > high ? high : x);
/** The market prices of a table whose lines are called "Oil at $50". */
const markets = (t: Exercise): number[] => (t.kind === 'grid' ? t.rows.filter((r) => /^Oil at/.test(r.label)).map((r) => numbers(r.label)[0]) : []);

describe('what moves a price', () => {
  it('oil', () => sorted('price/moves', 1, {
    up: [/pump less from next month/, /hurricane/, /^War breaks out/, /far emptier/, /^Factories in Asia/],
    down: [/^A recession/, /adds more barrels/, /fill much faster/, /starts to export again/, /more oil out of every well/],
    flat: [/as everybody expected/, /closed its hedges/, /mild winter/, /same size merge/],
  }));
  it('oil or gas', () => sorted('price/moves', 2, {
    gas: [/cold January/, /hot August/, /export gas by ship/, /closes an export plant/, /Producers in Pennsylvania/, /battery and solar/],
    oil: [/^OPEC cuts/, /narrow strait/, /^Airlines/, /^China buys/, /electric$/, /empty tanker/],
  }));
  it('which way the strip slopes', () => {
    sorted('price/strip', 1, {
      back: [/next month costs more than oil for next year/, /^Barrels are scarce/, /a price below today/, /would rather sell it now/, /buys the next ones for less/],
      cont: [/next year costs more than oil for next month/, /more oil than anybody needs/, /has to pay for a tank/, /fills a rented tank/, /a price above today/],
    });
    same('price/strip', 2, (t) => { const [now, a, b, va, vb] = pick(t.prompt, /^Oil sells for (\$[\d.]+) today\. Futures are at (\$[\d.]+) for next year and (\$[\d.]+) for .* swap (\d+) million barrels next year and (\d+) million/), all = a * va + b * vb; return [all, all / (va + vb), now - all / (va + vb)]; });
  });
});

describe('hedges', () => {
  it('a swap, a collar, a floor', () => {
    same('price/hedge', 1, (t) => { const [at, floor, cap, market] = pick(t.prompt, /a swap at (\$[\d.]+), or a collar with a floor at (\$[\d.]+) and a cap at (\$[\d.]+)\..*oil averages (\$[\d.]+)\./); return [at, between(floor, market, cap)]; });
    same('price/hedge', 2, (t) => { const [floor, cap, cost] = pick(t.prompt, /a floor of (\$[\d.]+) .* selling a cap at (\$[\d.]+), .* for (\$[\d.]+) a barrel/); expect(markets(t)).toHaveLength(3); return [...markets(t).flatMap((m) => [between(floor, m, cap), Math.max(floor, m) - cost]), cap + cost]; });
    same('price/hedge', 3, (t) => {
      const [floor, cap, higher, sold] = pick(t.prompt, /a floor at (\$[\d.]+) and a cap at (\$[\d.]+)\. .* a higher cap, at (\$[\d.]+)\. .* of its own at (\$[\d.]+):/);
      expect([sold < floor, floor < cap, cap < higher]).toEqual([true, true, true]);
      return markets(t).flatMap((m) => [between(floor, m, cap), m < sold ? m + floor - sold : between(floor, m, higher)]);
    });
  });
  it('only a part is hedged', () => {
    same('price/half', 1, (t) => { const [part, at, low, high] = pick(t.prompt, /swapped (\d+%) of its oil at (\$[\d.]+)\. .* oil averages (\$[\d.]+)\? And if it averages (\$[\d.]+)\?/); return [low, high].map((m) => m + part * (at - m)); });
    same('price/half', 2, (t) => { const [made, sold, at, low, high] = pick(t.prompt, /makes (\d+) million barrels in a year and has swapped (\d+) million of them at (\$[\d.]+)\. .* oil averages (\$[\d.]+), and if it averages (\$[\d.]+)\?/), m = [low, high], oil = m.map((x) => x * made), swap = m.map((x) => (at - x) * sold), all = m.map((_, i) => oil[i] + swap[i]); return [...oil, ...swap, ...all, ...all.map((x) => x / made)]; });
    same('price/half', 3, (t) => { const [hoped, at, made, market] = pick(t.prompt, /expected (\d+) million barrels this year and swapped all of them at (\$[\d.]+)\. .* made only (\d+) million\. Oil averaged (\$[\d.]+)\./), paid = hoped * (market - at); return [made * market, paid, (hoped - made) * (market - at), (made * market - paid) / made]; });
    for (const t of cases('price/half', 3)) { const [at] = pick(t.prompt, /at (\$[\d.]+)\. The new wells/); expect(asked(t)[3], 'less than the swap price').toBeLessThan(at); }
  });
  it('the limit of a loan', () => {
    same('price/limit', 2, (t) => {
      const [before, after, debt, limit, part] = pick(t.prompt, /earns (\$[\d,]+m) of EBITDAX .* it would earn (\$[\d,]+m)\. It owes (\$[\d,]+m), .* debt of ([\d.]+x) EBITDAX .* swapped (\d+%) of its oil/), saved = part * (before - after), held = after + saved;
      expect(grid(t, /^EBITDAX/)[0]).toBe(after);
      expect(debt / after, 'breaks the limit').toBeGreaterThan(limit);
      expect(debt / held, 'meets the limit').toBeLessThan(limit);
      return [saved, held, debt / after, debt / held];
    });
    same('price/limit', 3, (t) => { const [before, after, debt, limit] = pick(t.prompt, /earns (\$[\d,]+m) of EBITDAX .* would earn (\$[\d,]+m) at .* It owes (\$[\d,]+m), .* debt of ([\d.]+x) EBITDAX/), need = debt / limit; return [need, need - after, (need - after) / (before - after)]; });
  });
  it('costs stay, so EBITDAX falls by more than oil', () => {
    for (const level of [2, 3] as const) for (const t of cases('price/limit', level)) {
      const [before, from] = pick(t.prompt, /earns (\$[\d,]+m) of EBITDAX with oil at (\$[\d.]+)/), [to, after] = level === 2 ? pick(t.prompt, /\. At (\$[\d.]+) it would earn (\$[\d,]+m)/) : pick(t.prompt, /would earn (\$[\d,]+m) at (\$[\d.]+)/).reverse();
      expect(1 - after / before, t.prompt).toBeGreaterThan(1 - to / from);
    }
  });
});

describe('where it is, and when', () => {
  it('gas in West Texas', () => {
    same('price/basis', 1, (t) => { const [hub, local, made] = pick(t.prompt, /for (\$[\d.]+) at Henry Hub in Louisiana and for (\$[\d.]+) at Waha .* sells ([\d,]+) mcf a day/); return [local - hub, made * (hub - local)]; });
    same('price/basis', 2, (t) => { const [barrels, mcf, price, run, good, bad] = pick(t.prompt, /makes ([\d,]+) barrels of oil and ([\d,]+) mcf of gas a day\. Oil sells for (\$[\d.]+)\. .* costs (\$[\d,]+) a day\. .* gas sells for (\$[\d.]+)\. .* has to pay (\$[\d.]+) for each/), oil = barrels * price; expect(grid(t, /^Running/)).toEqual([-run, -run]); return [oil, oil, mcf * good, -mcf * bad, oil + mcf * good - run, oil - mcf * bad - run]; });
    same('price/basis', 3, (t) => { const [at, hub, local, gap] = pick(t.prompt, /that gas at (\$[\d.]+), .* Henry Hub averages (\$[\d.]+) and Waha (\$[\d.]+)\. .* a basis swap at (\$[\d.]+) below/); return [local + at - hub, at - gap]; });
  });
  it('a tank', () => same('price/tank', 2, (t) => {
    const [now, later] = pick(t.prompt, /today for (\$[\d.]+) and sell it now for delivery in (?:a year|six months) at (\$[\d.]+)\./), [cents, rate] = pick(t.prompt, /costs (\d+) cents a barrel for each month, and the money for the oil costs (\d+%) a year/), months = /in a year at/.test(t.prompt) ? 12 : 6, tank = (cents / 100) * months, interest = (now * rate * months) / 12;
    return [tank, interest, now + tank + interest, later - now - tank - interest];
  }));
  it('the view follows the facts on the page', () => {
    for (const t of cases('price/view', 2)) {
      const down = /tanks have filled/.test(t.prompt), said = String(t.solution.say), [now, later] = pick(t.prompt, /Oil is at (\$[\d.]+), and futures for a year from now are at (\$[\d.]+)/);
      expect(/have added \d+ rigs/.test(t.prompt)).toBe(down);
      expect(later > now, 'plenty of oil means a later price that is higher').toBe(down);
      expect(said).toContain(`lean ${down ? 'down' : 'up'}`);
      expect(said).toContain(down ? 'If it cuts next week' : 'If it adds a lot');
    }
  });
});

describe('worked out on paper', () => {
  hand('price/moves', 1, 0, ['more oil out of every well', 'far emptier'], ['down', 'flat', 'flat', 'down', 'up', 'up', 'up']);
  hand('price/moves', 2, 0, ['Airlines', 'empty tanker'], ['oil', 'gas', 'gas', 'oil', 'gas', 'oil']);
  hand('price/hedge', 1, 0, ['a swap at $70', 'a floor at $62', 'a cap at $85', 'oil averages $96'], [70, 85]);
  hand('price/hedge', 2, 0, ['a floor of $60', 'a cap at $78', 'for $2.50 a barrel', 'Oil at $50', 'Oil at $93'], [60, 57.5, 70, 67.5, 78, 90.5, 80.5]);
  hand('price/hedge', 3, 0, ['a floor at $55', 'a cap at $70', 'higher cap, at $76', 'its own at $45', 'Oil at $37', 'Oil at $73'], [55, 47, 55, 55, 70, 73]);
  hand('price/strip', 1, 0, ['sells the old ones', 'Barrels are scarce'], ['back', 'back', 'back', 'cont', 'cont', 'cont']);
  hand('price/strip', 2, 0, ['for $85 today', '$78 for next year', '$74 for the year after', '5 million barrels', '3 million'], [612, 76.5, 8.5]);
  hand('price/half', 1, 0, ['50% of its oil at $65', 'averages $47', 'averages $85'], [56, 75]);
  hand('price/half', 2, 0, ['makes 6 million', 'swapped 3 million', 'at $70', 'averages $59', 'averages $93'], [354, 558, 33, -69, 387, 489, 64.5, 81.5]);
  hand('price/half', 3, 0, ['expected 10 million', 'at $60', 'made only 8 million', 'averaged $80'], [640, 200, 40, 55]);
  hand('price/basis', 1, 0, ['$3.10 at Henry Hub', '$1.30 at Waha', '80,000 mcf'], [-1.8, 144_000]);
  hand('price/basis', 2, 0, ['1,500 barrels of oil and 3,000 mcf', 'sells for $65', 'costs $9,000 a day', 'gas sells for $3.', 'pay $1.50'], [97_500, 97_500, 9000, -4500, 97_500, 84_000]);
  hand('price/basis', 3, 0, ['that gas at $3.90', 'averages $3.10', 'Waha $0.40', '$1.50 below'], [1.2, 2.4]);
  hand('price/limit', 2, 0, ['earns $600m', 'would earn $300m', 'owes $1,400m', 'swapped 60%'], [180, 480, 4.667, 2.917]);
  hand('price/limit', 3, 0, ['earns $700m', 'would earn $400m', 'owes $1,900m', '4x EBITDAX'], [475, 75, 0.25]);
  hand('price/tank', 2, 0, ['today for $80', 'in six months at $82', '40 cents', '6% a year'], [2.4, 2.4, 84.8, -2.8]);
  hand('price/view', 2, 0, ['Oil is at $65', 'are at $62', 'emptied for 9 weeks', 'let go 47 rigs'], ['$65', 'Fewer rigs', 'demand runs ahead', 'lean up', 'adding a lot', 'nobody knows']);
});

everyDrill();
