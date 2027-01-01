/** Reserves: the sums a student does on paper, the interview questions, and what a price move has to do. */
import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { sum } from '~/core/num';
import * as R from '~/finance/energy/reserves';
import { npv } from '~/finance/tvm';
import { broken, complaint, many, near, sentences } from '../valuation/helpers';
import { hand, wellWritten } from './hand';

describe('by hand', () => {
  it('PV-10 of three years of cash, as in energy.reserves-03', () => {
    const p = R.pvTen([550, 440, 330]);
    hand('PV-10', p.value, 1111.57, 0.005); // 500 + 363.636 + 247.934
    hand('cash before discounting', p.total, 1320);
    wellWritten(p.steps);
  });
  it('the standardized measure takes the income tax off', () => {
    const s = R.standardizedMeasure({ cash: [550, 440, 330], tax: [110, 66, 33] });
    hand('after tax', s.value, 932.23, 0.005); // 1,111.570 - (100 + 54.545 + 24.793)
    wellWritten(s.steps);
  });
  it('cash that fades 20% a year, as in energy.nav-01', () => {
    const f = R.fading({ first: 470, decline: 0.2 });
    hand('worth today', f.value, 1566.667, 0.001); // 470 / 0.30
    wellWritten(f.steps);
  });
  it('haircuts by class, as in energy.reserves-07', () => {
    const h = R.haircut([{ category: 'pdp', value: 600 }, { category: 'pdnp', value: 100 }, { category: 'pud', value: 500 }, { category: 'probable', value: 300 }]);
    hand('in the report', h.value, 1500);
    hand('what to pay for', h.counted, 1040, 1e-9); // 600 + 80 + 300 + 60
    wellWritten(h.steps);
  });
  it('reserve life, as in energy.reserves-04', () => {
    const l = R.reserveLife({ reserves: 400, production: 40, producing: 160 });
    hand('all of it', l.years, 10); // 400 / 40
    hand('flowing wells', l.flowing, 4); // 160 / 40
    wellWritten(l.steps);
  });
  it('150% replaced, as in energy.reserves-08', () => {
    const r = R.rollForward({ opening: 300, produced: 20, drilled: 10, bought: 8, revised: 12, spent: 200, paid: 88 });
    hand('closing', r.closing, 310); // 300 - 20 + 10 + 8 + 12
    hand('replaced in all', r.all, 1.5); // 30 / 20
    hand('by drilling', r.byDrilling, 0.5); // 10 / 20
    hand('cost of a barrel from drilling', r.finding, 20); // $200m / 10m
    hand('with the ones it bought', r.allIn, 16); // $288m / 18m
    wellWritten(r.steps);
    hand('recycle ratio at $30 a barrel', R.recycleRatio({ netback: 30, finding: 20 }).ratio, 1.5);
    hand('and at $15', R.recycleRatio({ netback: 15, finding: 20 }).ratio, 0.75);
    for (const netback of [30, 20, 15]) wellWritten(R.recycleRatio({ netback, finding: 20 }).steps);
  });
  it('down 15% with nothing sold, as in energy.reserves-06', () => {
    const r = R.rollForward({ opening: 400, produced: 40, drilled: 40, revised: -60 });
    hand('closing', r.closing, 340); // 400 - 40 + 40 - 60
    hand('change', r.change, -0.15, 1e-12);
    wellWritten(r.steps);
    wellWritten(R.rollForward({ opening: 100, produced: 10, drilled: 0, sold: 20 }).steps);
  });
  it('the SEC price', () => {
    const p = R.secPrice([80, 80, 78, 76, 74, 72, 70, 68, 66, 64, 62, 62]);
    hand('average of twelve', p.price, 71, 1e-9); // 852 / 12
    expect(p.steps[0].say).toContain('$9.00 too high for today');
    wellWritten(p.steps);
    expect(R.secPrice(Array.from({ length: 12 }, () => 70)).steps[0].say).not.toContain('too');
    expect(R.secPrice([60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 72]).steps[0].say).toContain('$11.00 too low for today');
  });
  it('five years of drilling, as in energy.reserves-05', () => {
    const before = R.fiveYearRule({ locations: 300, perYear: 40 }), after = R.fiveYearRule({ locations: 300, perYear: 25 });
    hand('counted at 40 a year', before.counted, 200); // 40 * 5
    hand('left out', before.left, 100);
    hand('that come off when it drills 25', before.counted - after.counted, 75); // 200 - 125
    hand('when all of them fit', R.fiveYearRule({ locations: 90, perYear: 40 }).counted, 90);
    for (const x of [before, after, R.fiveYearRule({ locations: 90, perYear: 40 })]) wellWritten(x.steps);
  });
  it('one class, year by year', () => {
    // 10m boe, then 5, then 2.5. Each leaves 60 * 0.5 - 10 = $20, less $60m a year: 140, 40, then a loss of 10, so it stops after two years.
    const g: R.Group = { category: 'pud', first: 10, decline: 0.5, starts: 1, cost: 100, keeps: 0.5, perBoe: 10, yearly: 60 }, v = R.valueGroup(g, 60);
    expect(v.flows).toEqual([0, -100, 140, 40]);
    hand('barrels', v.volume, 15); // 10 + 5
    hand('cash', v.cash, 80); // 180 - 100
    hand('worth at 10%', v.value, 54.8460, 0.0001); // -100 / 1.1 + 140 / 1.21 + 40 / 1.331 = -90.9091 + 115.7025 + 30.0526
    // At $50 each barrel leaves $15: 90 in the first year and 15 in the second. That is 105, just enough.
    hand('cash at $50', R.valueGroup(g, 50).cash, 5);
    // At $46 it leaves $13: 70, then 5. That is 75 against 100, so none of it counts.
    expect(R.valueGroup(g, 46)).toMatchObject({ counts: false, volume: 0, value: 0, cash: 0 });
  });
});

const some = (rng: Rng): R.Group[] => R.CATEGORIES.map((c, i): R.Group => ({ category: c.id, first: rng.float(1, 15), decline: rng.float(0.08, 0.4), starts: i ? i : 0, cost: i ? rng.float(5, 300) : 0, keeps: rng.float(0.4, 0.85), perBoe: rng.float(6, 18), yearly: rng.float(0, 30) }));
describe('what always holds', () => {
  it('PV-10 falls when the price falls, and by more than the price', () => {
    expect(many('price', 60, (rng) => {
      const g = some(rng), high = rng.float(60, 90), low = high * rng.float(0.7, 0.95), m = R.priceMove(g, high, low), out: string[] = [];
      if (!(m.after.pv10 < m.before.pv10) || !(m.after.proved <= m.before.proved)) out.push('did not fall');
      if (!(m.after.pv10 / m.before.pv10 < low / high + 1e-9)) out.push(`fell only to ${m.after.pv10 / m.before.pv10} at ${low / high}`);
      for (const r of m.rows) if (r.after.counts && r.after.value > r.before.value + 1e-9) out.push(`${r.category.id} rose`);
      return [...out, ...broken(m.rows.map((r) => ({ ...r, volume: r.volume ?? 0, value: r.value ?? 0 }))), ...sentences([m.say, ...m.rows.map((r) => r.why)])];
    })).toEqual([]);
  });
  it('the total is the proved classes and nothing else', () => {
    const r = R.reserveReport(R.EXAMPLE_GROUPS, 70), proved = r.rows.filter((x) => x.category.proved);
    expect(proved.map((x) => x.category.id)).toEqual(['pdp', 'pdnp', 'pud']);
    expect(r.pv10).toBeCloseTo(sum(proved.map((x) => x.value)), 9);
    expect(r.proved).toBeCloseTo(sum(proved.map((x) => x.volume)), 9);
    for (const x of r.rows) expect(npv(0.1, x.flows)).toBeCloseTo(x.value, 9);
  });
  it('undrilled wells are hit harder than flowing ones, in the example', () => {
    const { rows } = R.priceMove(R.EXAMPLE_GROUPS, 70, 60), by = Object.fromEntries(rows.map((r) => [r.category.id, r.value!]));
    expect(by.pud).toBeLessThan(by.pdp);
    expect(by.probable).toBeLessThan(by.pud);
  });
  it('fading cash is worth the same as adding up four hundred years of it', () => {
    expect(many('fading', 30, (rng) => { const first = rng.float(10, 500), decline = rng.float(0.05, 0.5), rate = rng.float(0.05, 0.2); return near(R.fading({ first, decline, rate }).value, npv(rate, [0, ...Array.from({ length: 400 }, (_, i) => first * (1 - decline) ** i)]), 1e-7) ? [] : ['not the same']; })).toEqual([]);
  });
  it('a haircut can be turned into a rate that takes off as much', () => {
    const flows = [0, 0, -100, 140, 90, 60, 40, 20], r = R.rateLikeHaircut(flows, 0.6)!;
    expect(r).toBeGreaterThan(0.1);
    expect(npv(r, flows)).toBeCloseTo(0.6 * npv(0.1, flows), 9);
  });
});

describe('words', () => {
  it('the classes and the rules read well', () => {
    expect(sentences([...R.CATEGORIES.map((c) => c.what), ...R.RULES.flatMap((r) => [r.rule, r.why])])).toEqual([]);
    expect(R.CATEGORIES.map((c) => c.keep)).toEqual([...R.CATEGORIES.map((c) => c.keep)].sort((a, b) => b - a));
  });
  it('the report explains itself at any price', () => { for (const p of [35, 45, 55, 70, 90]) wellWritten(R.reserveReport(R.EXAMPLE_GROUPS, p).steps, `at ${p}`); });
  it('a price move is told the right way round', () => {
    expect(R.priceMove(R.EXAMPLE_GROUPS, 70, 55).say).toMatch(/^The price falls 21\.4%\..*the PV-10 falls/);
    expect(R.priceMove(R.EXAMPLE_GROUPS, 55, 70).say).toMatch(/^The price rises 27\.3%\..*the PV-10 rises/);
    const possible = (a: number, b: number) => R.priceMove(R.EXAMPLE_GROUPS, a, b).rows[4].why;
    expect(possible(70, 50)).toContain('drops out');
    expect(possible(50, 70)).toContain('comes onto the list');
    expect(possible(40, 45)).toContain('does not pay at either price');
    expect(possible(70, 60)).toContain('not 10% a year on top');
    const flowing = (a: number, b: number) => R.priceMove(R.EXAMPLE_GROUPS, a, b).rows.slice(0, 3).map((r) => r.why);
    expect(flowing(70, 55)).toEqual(['Each barrel leaves less, and the wells stop paying 2 years sooner.', 'Each barrel leaves less, and the wells stop paying 2 years sooner.', 'Each barrel leaves less and the cost of drilling stays the same, so the loss lands on what was left after it.']);
    expect(flowing(55, 70)).toEqual(['Each barrel leaves more, and the wells stop paying 2 years later.', 'Each barrel leaves more, and the wells stop paying 2 years later.', 'Each barrel leaves more and the cost of drilling stays the same, so the gain lands on what was left after it.']);
  });
  it('and in the corners', () => {
    const said = (a: number, b: number) => String(R.priceMove(R.EXAMPLE_GROUPS, a, b).say), total = (p: number) => R.reserveReport(R.EXAMPLE_GROUPS, p).pv10;
    expect(said(45, 45)).toBe('The price did not move, so there is no change to compare.');
    expect(said(15, 16)).toBe('No proved class pays at either price, so there are no proved reserves to compare.');
    expect(said(15, 70)).toBe('At $15.00 no proved class pays, so there are no proved reserves. At $70.00 there are 106.2m boe, with a PV-10 of $1,951.6m.');
    expect(said(70, 15)).toBe('At $15.00 no proved class pays any more, so all 106.2m boe of proved reserves are gone. The oil is still in the ground.');
    // From $43 to $44 the wells still to drill earn back their cost and join the list. At 10% they lose more than the flowing wells gain, so more barrels are worth less.
    expect(total(44)).toBeLessThan(total(43));
    expect(said(43, 44)).toMatch(/^The price rises 2\.3%\. Proved reserves go from 75\.7m boe to 100\.6m boe, and the PV-10 falls 3\.6%\. Wells that earn back their cost, but not 10% a year on top/);
    expect(said(44, 43)).toMatch(/^The price falls 2\.3%\..* and the PV-10 rises 3\.7%\. Wells that earn back their cost/);
    expect(said(44, 45)).toMatch(/Proved reserves stay at 100\.6m boe, and the PV-10 rises 7\.6%\. Costs do not move with the price/);
    // No number stands behind "none" when there was nothing before.
    expect(R.priceMove(R.EXAMPLE_GROUPS, 15, 70).rows.map((r) => r.value)).toEqual([null, null, null, null, null]);
    expect(sentences([[45, 45], [15, 16], [15, 70], [70, 15], [43, 44], [44, 43], [44, 45]].flatMap(([a, b]) => { const m = R.priceMove(R.EXAMPLE_GROUPS, a, b); return [m.say, ...m.rows.map((r) => r.why)]; }))).toEqual([]);
  });
  it('a drilling plan has no half wells', () => { for (const f of [() => R.fiveYearRule({ locations: 100, perYear: 1.5 }), () => R.fiveYearRule({ locations: 10.5, perYear: 2 }), () => R.fiveYearRule({ locations: 10, perYear: 2, years: 2.5 })]) expect(complaint(f)).toContain('whole numbers'); });
  it('inputs that make no sense get a sentence', () => {
    for (const f of [() => R.secPrice([70]), () => R.pvTen([]), () => R.rollForward({ opening: 10, produced: 20, drilled: 0 }), () => R.reserveLife({ reserves: 0, production: 1 }), () => R.haircut([]), () => R.recycleRatio({ netback: 1, finding: 0 })]) expect(complaint(f)).not.toBe('');
  });
  it('says what was bought only when something was', () => {
    const why = (o: Partial<R.RollInput>) => { const s = R.rollForward({ opening: 300, produced: 20, drilled: 10, spent: 200, paid: 90, ...o }).steps.at(-1)!; return `${s.label}: ${String(s.say)}`; };
    expect(why({})).toBe('With what it paid for wells: Add what it paid for wells. No barrels came with them.');
    expect(why({ bought: 5 })).toBe('With the ones it bought: Add what it paid for wells, and the barrels that came with them.');
    expect(why({ drilled: 0, bought: 10 })).toBe('Cost of each barrel it added: Drilling added no barrels, and the money is gone all the same. Divide all of it by the barrels it bought.');
  });
});
