/**
 * Drills on what a producer is measured by, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - `hand` holds answers worked out on paper from the question alone, one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import { gaveUp } from '~/drills/energy/_kit';
import { drills } from '~/drills/energy/metrics';
import { asked, drillBook, fact, grid, pick } from '../helpers/drillbook';

const { cases, same, chosen, matched, hand, everyDrill } = drillBook('energy', drills, gaveUp);

describe('earnings', () => {
  it('EBITDAX', () => {
    same('metrics/x', 1, (t) => { const [sales, costs, look] = pick(t.prompt, /sells (\$[\d,]+m), pays (\$[\d,]+m) to run the business, and spends (\$[\d,]+m) on a search/); expect([...grid(t, /^Sales/), ...grid(t, /^Costs/)]).toEqual([sales, sales, -costs, -costs]); return [-look, 0, sales - costs - look, sales - costs, sales - costs, sales - costs]; });
    same('metrics/x', 2, (t) => { const base = [/^Net income/, /^Interest/, /^Income tax/, /^DD&A/].map((re) => fact(t, re)).reduce((a, b) => a + b); return [base, base + fact(t, /^Exploration/) + fact(t, /^Write-down/)]; });
  });
  it('failed wells', () => same('metrics/dry', 2, (t) => {
    const [wells, each, years] = pick(t.prompt, /drills (\d+) exploration wells at (\$[\d.]+m) each .* every year for (\d+) years/), dry = /One of them finds/.test(t.prompt) ? 1 : pick(t.prompt, /(\d+) of them find nothing/)[0], good = (wells - dry) * each;
    return [good, wells * each, dry * each + good / years, (wells * each) / years, good / years, (wells * each) / years];
  }));
  it('a lower price through three statements', () => {
    const read = (prompt: string): number[] => pick(prompt, /falls by (\$[\d.]+) a barrel .* sells (\d+) million barrels a year/);
    same('metrics/three', 2, (t) => { const [fall, made] = read(t.prompt), sales = fall * made, pre = sales * 0.95; expect(t.prompt).toContain('Production tax is 5%'); expect(t.prompt).toContain('income tax is 25%'); return [sales, pre, pre * 0.75, pre * 0.75]; });
    same('metrics/three', 3, (t) => { const [fall, made] = read(t.prompt), [part] = pick(t.prompt, /swapped (\d+%) of that oil/), sales = fall * made, pre = sales - sales * part - sales * 0.05; expect(t.prompt).toContain('Production tax is 5%'); return [sales * part, pre, pre * 0.75]; });
  });
  it('the ceiling test', () => {
    same('metrics/ceiling', 2, (t) => { const [book, to, tax] = pick(t.prompt, /on the books at (\$[\d,]+m)\. .* no more than (\$[\d,]+m)\. The tax rate is (\d+%)/); return [book - to, (book - to) * (1 - tax), 0, 0]; });
    same('metrics/ceiling', 3, (t) => {
      const [high, low, slope, top, book] = pick(t.prompt, /Oil was at (\$[\d.]+) all of last year\. .* falls to (\$[\d.]+) and stays .* takes (\$[\d.]+m) off the ceiling\. .* the ceiling is (\$[\d,]+m), and the wells are on the books at (\$[\d,]+m)/);
      const mean = [3, 6].map((m) => ((12 - m) * high + m * low) / 12), limit = mean.map((m) => top - (high - m) * slope);
      expect(book, 'below the ceiling to start with').toBeLessThan(top);
      return [...mean, ...limit, book - limit[0], limit[0] - limit[1]];
    });
    for (const t of cases('metrics/ceiling', 3)) for (const x of asked(t)) expect(x, t.prompt).toBeGreaterThan(0);
  });
});

describe('what it is worth, and what a barrel leaves', () => {
  it('multiples', () => {
    same('metrics/multiples', 1, (t) => { const [equity, debt, x, made] = pick(t.prompt, /are worth (\$[\d,.]+m)\. It has (\$[\d,.]+m) of net debt, earns (\$[\d,]+m) of EBITDAX a year and makes ([\d,]+) boe a day/), ev = equity + debt; return [ev, ev / x, (ev / made) * 1e6]; });
    matched('metrics/multiples', 2, [[/^EV \/ EBITDAX/, 'What new wells cost, and how many are left to drill'], [/flowing barrel$/, 'What a barrel earns, and how fast the wells fade'], [/proved barrel$/, 'How soon the barrels come out'], [/NAV$/, 'Mistakes in the model behind it'], [/^A free cash flow yield/, 'Whether the company drills enough to stay the same size']]);
  });
  it('two deals', () => {
    chosen('metrics/flowing', 1, (t) => {
      const [fa, xa, fb, xb] = pick(t.prompt, /at (\$[\d,]+) for each flowing barrel and ([\d.]+x) EBITDAX\. .* trades at (\$[\d,]+) and ([\d.]+x)\./);
      expect([fa > fb, xa < xb, fa / xa > fb / xb]).toEqual([true, true, true]);
      return 'Each of its barrels earns more, probably because more of them are oil';
    });
    same('metrics/flowing', 2, (t) => { const [made] = pick(t.prompt, /make ([\d,]+) boe a day/), paid = grid(t, /^Paid/), each = grid(t, /^Cash on each/), year = each.map((m) => (made * m * 365) / 1e6), price = paid.map((p) => (made * p) / 1e6); return [...year, ...price, ...price.map((p, i) => p / year[i])]; });
    same('metrics/flowing', 3, (t) => { const [paid, made, each, fall, want] = pick(t.prompt, /pays (\$[\d,]+) for each flowing barrel .* makes ([\d,]+) boe a day\. Each boe leaves (\$[\d.]+) of cash .* falls (\d+%) every year .* wants (\d+%) a year/), price = (paid * made) / 1e6, year = (made * each * 365) / 1e6; let worth = 0; for (let i = 0, c = year, d = 1; i < 400; i++) { d /= 1 + want; worth += c * d; c *= 1 - fall; } return [price, year, worth, price - worth]; });
  });
  it('the netback', () => {
    same('metrics/netback', 1, (t) => { const [at, royalty, tax, run, move] = pick(t.prompt, /oil for (\$[\d.]+) a barrel\. .* royalty of (\d+%)\. The state takes (\d+%) of .* costs (\$[\d.]+) for each barrel it makes, and moving the oil (\$[\d.]+)/), own = at - at * royalty, after = own - own * tax; return [own, after, after - run - move]; });
    same('metrics/netback', 2, (t) => { const [royalty, tax, cost, high, low] = pick(t.prompt, /royalty of (\d+%), production tax of (\d+%) .* and (\$[\d.]+) a barrel to run .* falls from (\$[\d.]+) to (\$[\d.]+)\./), p = [high, low], r = p.map((x) => x * royalty), s = p.map((x, i) => (x - r[i]) * tax), kept = p.map((x, i) => x - r[i] - s[i] - cost); return [...r.map((x) => -x), ...s.map((x) => -x), ...kept, (kept[0] - kept[1]) / kept[0]]; });
  });
  it('what it takes to stand still', () => same('metrics/upkeep', 2, (t) => { const at = pick(t.prompt, /trades at ([\d.]+x) EBITDA, and .* at ([\d.]+x) EBITDAX/), x = grid(t, /^EBITDA or/), up = grid(t, /^To stay/), kept = x.map((v, i) => v + up[i]), ev = x.map((v, i) => v * at[i]); return [...kept, ...ev, ...ev.map((v, i) => v / kept[i])]; }));
});

describe('worked out on paper', () => {
  hand('metrics/x', 1, 0, ['sells $1,000m', 'pays $430m', 'spends $90m'], [-90, 0, 480, 570, 570, 570]);
  hand('metrics/x', 2, 0, ['Net income 170', 'Interest 110', 'Income tax 57', 'DD&A 540', 'Exploration expense 25', 'Write-down of wells 400'], [877, 1302]);
  hand('metrics/dry', 2, 0, ['11 exploration wells at $8m each', '3 of them find nothing', 'for 4 years'], [64, 88, 40, 22, 16, 22]);
  hand('metrics/multiples', 1, 0, ['worth $2,205m', '$945m of net debt', '$700m of EBITDAX', '50,000 boe a day'], [3150, 4.5, 63_000]);
  hand('metrics/multiples', 2, 0, ['EV / EBITDAX of 3.5x', 'Shares at 0.7x NAV'], ['What new wells cost', 'What a barrel earns', 'How soon', 'Mistakes in the model', 'Whether the company drills enough']);
  hand('metrics/flowing', 1, 0, ['$60,000 for each flowing barrel', '4.3x EBITDAX', '$25,000 and 5.5x'], ['Each of its barrels earns more']);
  hand('metrics/flowing', 2, 0, ['35,000 boe a day', 'Paid for each flowing boe 62500 25000', 'Cash on each boe 44 12'], [562.1, 153.3, 2187.5, 875, 3.89, 5.71]);
  hand('metrics/flowing', 3, 0, ['pays $57,500', '35,000 boe a day', 'leaves $38', 'falls 30%', 'wants 10%'], [2012.5, 485.45, 1213.6, 798.9]);
  hand('metrics/netback', 1, 0, ['oil for $72', 'royalty of 25%', 'takes 10%', 'costs $9', 'the oil $4'], [54, 48.6, 35.6]);
  hand('metrics/netback', 2, 0, ['royalty of 25%', 'tax of 5%', '$12 a barrel', 'from $84 to $48'], [-21, -12, -3.15, -1.8, 47.85, 22.2, 0.536]);
  hand('metrics/three', 2, 0, ['falls by $20', '24 million barrels', 'no hedges'], [480, 456, 342, 342]);
  hand('metrics/three', 3, 0, ['falls by $15', '4 million barrels', 'swapped 50%'], [30, 27, 20.25]);
  hand('metrics/ceiling', 2, 0, ['on the books at $4,300m', 'no more than $3,100m', 'tax rate is 25%'], [1200, 900, 0, 0]);
  hand('metrics/ceiling', 3, 0, ['Oil was at $76', 'falls to $44', 'takes $60m off', 'ceiling is $3,560m', 'on the books at $3,400m'], [68, 60, 3080, 2600, 320, 480]);
  hand('metrics/upkeep', 2, 0, ['at 8x EBITDA', 'at 3.5x EBITDAX', 'EBITDA or EBITDAX 1200 1300', 'To stay the same size -120 -780'], [1080, 520, 9600, 4550, 8.89, 8.75]);
});

everyDrill();
