/**
 * Drills on what a producer is worth, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - `hand` holds answers worked out on paper from the question alone, one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import { gaveUp } from '~/drills/energy/_kit';
import { drills } from '~/drills/energy/nav';
import { drillBook, fact, grid, pick } from '../helpers/drillbook';

const { cases, same, sorted, matched, ordered, hand, everyDrill } = drillBook('energy', drills, gaveUp);
/** Cash that comes at the end of each year and falls for good, added up one year at a time. */
const fading = (cash: number, rate: number, fall: number, years = 600): number => { let total = 0; for (let y = 1, c = cash, d = 1; y <= years; y++) { d /= 1 + rate; total += c * d; c *= 1 - fall; } return total; };

describe('what goes in', () => {
  it('adds, takes off or stays out', () => sorted('nav/parts', 1, {
    plus: [/^What the flowing wells will/, /^Wells nobody has drilled/, /^A pipeline/, /price above the futures/, /^Cash in/, /^Land next/], minus: [/^Twenty years of head/, /^Plugging/, /^The loan/, /^Bonds/, /price below the futures/], out: [/^A terminal/, /once cost to drill$/, /^The write-down/, /^The barrels it sold/, /EBITDAX$/],
  }));
  it('the order', () => ordered('nav/order', 1, [/^Forecast/, /^Multiply/, /^Take off royalties/, /^Discount/, /^Add the wells still/, /^Take off head office/, /^Divide/]));
  it('the price for the job', () => matched('nav/prices', 1, [[/^The strip, /, 'What to pay in a deal this month'], [/^The average of the past/, 'Holding two companies’ reserve reports side by side'], [/^A bank/, 'How much to lend against the wells'], [/^Flat cases/, 'Seeing how much the answer hangs on oil'], [/^The strip less/, 'What the company itself gets for a barrel']]));
});

describe('one share', () => {
  it('from the wells down', () => {
    same('nav/share', 1, (t) => { const [flowing, undrilled, office, plug, debt, shares] = [/^Flowing/, /^Undrilled/, /^Head office/, /^Plugging/, /^Net debt/, /^Diluted/].map((re) => fact(t, re)), firm = flowing + undrilled - office - plug; return [firm, firm - debt, (firm - debt) / shares]; });
    same('nav/share', 2, (t) => { const [shares, price] = pick(t.prompt, /There are (\d+) million shares, and one trades at (\$[\d.]+)\./), wells = grid(t, /^Wells/), off = grid(t, /^Head office/), debt = grid(t, /^Net debt/), left = wells.map((w, i) => w + off[i] + debt[i]); return [...left, ...left.map((x) => x / shares), price * shares - left[1]]; });
  });
  it('the market pays something for undrilled wells, and less than the NAV says', () => {
    for (const t of cases('nav/share', 2)) {
      const [shares, price] = pick(t.prompt, /There are (\d+) million shares, and one trades at (\$[\d.]+)\./), left = grid(t, /^Wells/).map((w, i) => (w + grid(t, /^Head office/)[i] + grid(t, /^Net debt/)[i]) / shares);
      expect(price).toBeGreaterThan(left[1]); expect(price).toBeLessThan(left[0]);
    }
  });
  it('working backward', () => same('nav/gap', 2, (t) => { const [nav, oil, wells, price, per] = pick(t.prompt, /is (\$[\d.]+) a share, with oil at (\$[\d.]+) for good\. (\$[\d.]+) of that .* trade at (\$[\d.]+)\. Each dollar on oil moves your NAV by (\$[\d.]+)/); return [price / nav, oil - (nav - price) / per, wells - (nav - price)]; }));
  it('a small fall in oil', () => same('nav/lever', 2, (t) => {
    const [kept, cost, wells, debt, fall] = pick(t.prompt, /keeps (\$[\d.]+) of each barrel .* costs (\$[\d.]+)\. Its wells are worth (\$[\d,]+m), and it owes (\$[\d,.]+m)\. Then oil falls (\d+%)/), then = kept * (1 - fall), after = (wells * (then - cost)) / (kept - cost);
    return [then, kept - cost, then - cost, after, wells - debt, after - debt, 1 - (after - debt) / (wells - debt)];
  }));
  it('the spoken one ends at the same share', () => {
    for (const t of cases('nav/walk', 2)) {
      const [flowing, undrilled, office, plug, debt, shares] = [/^Flowing/, /^Undrilled/, /^Head office/, /^Plugging/, /^Net debt/, /^Diluted/].map((re) => fact(t, re)), each = (flowing + undrilled - office - plug - debt) / shares;
      expect(String(t.solution.say)).toContain('$' + (each % 1 ? each.toFixed(2) : String(each)) + ' a share');
    }
  });
});

describe('cash over time', () => {
  it('cash that fades', () => {
    same('nav/shrink', 1, (t) => { const [cash, fall, rate] = pick(t.prompt, /bring in (\$[\d,]+m) in the next year, .* falls (\d+%) every year\. .* wants (\d+%) a year/), worth = fading(cash, rate, fall); return [worth, worth / cash]; });
    same('nav/shrink', 2, (t) => {
      const [asks, cash, rate, real] = pick(t.prompt, /asks (\$[\d,]+m) for .* bring in (\$[\d,]+m) in the next year.* You want (\d+%) a year\. .* expects (\d+%) a year/);
      let lo = 0, hi = 0.9;
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (fading(cash, rate, mid) > asks) lo = mid; else hi = mid; }
      return [lo, fading(cash, rate, real)];
    });
    same('nav/shrink', 3, (t) => { const [cash, fall, grow, rate] = pick(t.prompt, /bring in (\$[\d,]+m) in the next year, and that falls (\d+%) .* from then on (\d+%) growth .* Use (\d+%) a year/), worth = fading(cash, rate, fall), five = fading(cash, rate, fall, 5), later = fading(cash * (1 - fall) ** 4 * (1 + grow), rate, -grow, 1500) / (1 + rate) ** 5; return [worth, five, later, (five + later) / worth - 1]; });
  });
  it('a higher rate', () => {
    same('nav/rate', 3, (t) => { const [cash, fall, lump, years] = pick(t.prompt, /bring in (\$[\d,]+m) in the next year, and that falls (\d+%) .* one lump of (\$[\d,]+m) in (\d+) years/), at = (r: number): number[] => [fading(cash, r, fall), lump / (1 + r) ** years], a = at(0.1), b = at(0.2); return [...a, ...b, 1 - b[0] / a[0], 1 - b[1] / a[1]]; });
    for (const t of cases('nav/rate', 3)) { const [fall, years] = pick(t.prompt, /that falls (\d+%) .* in (\d+) years/); expect(1 - (1.1 / 1.2) ** years, t.prompt).toBeGreaterThan(0.1 / (0.2 + fall) + 0.1); }
  });
  it('wells that wait', () => {
    same('nav/inventory', 2, (t) => { const [all, pace, each, rate, keep] = pick(t.prompt, /has (\d+) places left to drill, and drills (\d+) of them a year\. Each well adds (\$[\d.]+m) .* use (\d+%) a year\. You count only (\d+%)/); expect(all).toBe(2 * pace); const year = pace * each, full = year / (1 + rate) + year / (1 + rate) ** 2; return [year, full, full * keep]; });
    same('nav/inventory', 3, (t) => {
      const [all, each, slow, fast, rate] = pick(t.prompt, /has (\d+) places left to drill\. Each well adds (\$[\d.]+m) .* pay for (\d+) wells a year\. .* could drill (\d+)\. .* at (\d+%)\./), years = [all / slow, all / fast], add = [slow * each, fast * each], worth = add.map((a, i) => { let v = 0; for (let y = 1; y <= years[i]; y++) v += a / (1 + rate) ** y; return v; });
      expect(years.every(Number.isInteger)).toBe(true);
      return [...years, ...add, ...worth, worth[1] - worth[0]];
    });
  });
});

describe('worked out on paper', () => {
  hand('nav/parts', 1, 0, ['oil at $80', 'Plugging the wells once', 'Land next to good wells', 'price below the futures', 'sold last year', 'A pipeline', 'write-down'], ['minus', 'plus', 'minus', 'out', 'plus', 'out']);
  hand('nav/share', 1, 0, ['Flowing wells 1290', 'after a haircut 640', 'Head office 170', 'Plugging the wells 60', 'Net debt 500', 'Diluted shares 80'], [1700, 1200, 15]);
  hand('nav/share', 2, 0, ['50 million shares', 'trades at $20.50', 'Wells 2475 1475', 'Head office and plugging -250 -250', 'Net debt -600 -600'], [1625, 625, 32.5, 12.5, 400]);
  hand('nav/order', 1, 0, ['85,000 boe a day'], ['Forecast how many', 'Multiply those', 'Take off royalties', 'Add the wells still', 'Take off head office', 'Divide by']);
  hand('nav/shrink', 1, 0, ['bring in $570m', 'falls 10%', 'wants 10%'], [2850, 5]);
  hand('nav/shrink', 2, 0, ['asks $300m', 'bring in $60m', 'want 10%', 'expects 20%'], [0.1, 200]);
  hand('nav/shrink', 3, 0, ['bring in $200m', 'falls 15%', '1% growth', 'Use 10%'], [800, 579.6, 727.5, 0.634]);
  hand('nav/rate', 3, 0, ['bring in $280m', 'falls 25%', '$100m in 9 years'], [800, 42.4, 622.2, 19.4, 0.222, 0.543]);
  hand('nav/inventory', 2, 0, ['100 places', 'drills 50', 'adds $3.3m', 'only 80%'], [165, 286.4, 229.1]);
  hand('nav/inventory', 3, 0, ['400 places', 'adds $1.5m', '50 wells a year', 'could drill 100', 'at 10%'], [8, 4, 75, 150, 400.1, 475.5, 75.4]);
  hand('nav/prices', 1, 0, ['Oil is at $85', 'less $4'], ['What to pay in a deal', 'Holding two companies', 'How much to lend', 'Seeing how much', 'What the company itself gets']);
  hand('nav/gap', 2, 0, ['is $65 a share', 'oil at $83', '$32 of that', 'trade at $52', 'NAV by $2'], [0.8, 76.5, 19]);
  hand('nav/walk', 2, 0, ['Flowing wells 3180', 'after a haircut 1100', 'Head office 100', 'Plugging the wells 80', 'Net debt 1400', 'Diluted shares 100', '$62 flat'], ['$3,180m', '$1,100m', '$180m for head office and plugging, and $1,400m', '$2,700m, or $27 a share', 'the strip, then $62', '$21.50']);
  hand('nav/lever', 2, 0, ['keeps $48', 'costs $24', 'worth $1,300m', 'owes $520m', 'falls 10%'], [43.2, 24, 19.2, 1040, 780, 520, 0.333]);
});

everyDrill();
