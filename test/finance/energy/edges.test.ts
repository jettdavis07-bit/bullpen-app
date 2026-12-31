/**
 * Where a rare input used to get the sentence of a common one: a bad first year, a price below zero, hedges on barrels that were never produced, one well where the words
 * say many. Found by somebody who had only the sentences and worked the numbers out again. The sums are next to each one.
 */
import { describe, expect, it } from 'vitest';
import { text } from '~/core/rich';
import * as A from '~/finance/energy/accounting';
import * as D from '~/finance/energy/assetdeal';
import * as C from '~/finance/energy/decline';
import * as H from '~/finance/energy/hedging';
import * as M from '~/finance/energy/metrics';
import * as P from '~/finance/energy/midstream';
import * as N from '~/finance/energy/nav';
import * as W from '~/finance/energy/power';
import * as L from '~/finance/energy/rbl';
import * as V from '~/finance/energy/reserves';
import * as E from '~/finance/energy/well';
import { hand, says, step } from './hand';

describe('flowing wells of a producer', () => {
  // 2m barrels in year 1, then 1m, 0.5m and so on. Each costs $10, and the field costs $1m a year.
  const field = (oil: number[]) => N.runBase({ rate: (2e6 / 365) * (Math.LN2 / 0.5), mix: { oil: 1, gas: 0, ngl: 0 }, decline: [0.5], taxes: 0, perBoe: 10, yearly: 1 }, { oil, gas: 3 });
  it('run through a bad year when the ones after it make up for it', () => {
    const r = field([9, 30, 5, 40]);
    // 2 * -$1 - $1m, 1 * $20 - $1m, 0.5 * -$5 - $1m, 0.25 * $30 - $1m, 0.125 * $30 - $1m, 0.0625 * $30 - $1m. The seventh year would lose $0.0625m.
    [-3, 19, -3.5, 6.5, 2.75, 0.875].forEach((cash, i) => hand(`year ${i + 1}`, r.rows[i].cash, cash, 1e-9)); expect(r.rows).toHaveLength(6);
    hand('worth', r.value, 16.98664, 1e-5); // -2.727273 + 15.702479 - 2.629602 + 4.439587 + 1.707534 + 0.493915
  });
  it('stop before a bad year that nothing makes up for', () => {
    const r = field([9, 30, 5, 20]); // -3, 19, -3.5, 1.5, 0.25: the last two bring back less than the third year takes
    expect(r.rows).toHaveLength(2); hand('worth', r.value, 12.975207, 1e-6); // -3 / 1.1 + 19 / 1.21
  });
  it('are shut today when they are worth less than nothing', () => {
    const r = field([0, 33, 5]); // -$21m and then $22m, which is -19.0909 + 18.1818 today
    expect(r).toEqual({ rows: [], value: 0, volume: 0 });
  });
  it('a year of cheap gas, in words', () => {
    // Gas at $1.50 for a year and $3.50 from then on. The first year loses a little under $1m, and the rest is worth $839.5m today.
    const r = N.runNav(N.PRODUCERS[1], { oil: 70, gas: [1.5, 3.5] });
    hand('flowing wells', r.base.value, 838.6, 0.05); expect(says(r, 'Flowing wells')).toMatch(/^In year 1 the wells cost \$0\.\d+m more than they bring in\. From year 2 they pay again\. Discount each year at 10%, until they stop paying after \d+ years\.$/);
    const base: N.Base = { rate: (2e6 / 365) * (Math.LN2 / 0.5), mix: { oil: 1, gas: 0, ngl: 0 }, decline: [0.5], taxes: 0, perBoe: 10, yearly: 1 }, dips = N.runNav({ name: 'Paper', base, areas: [], overhead: { yearly: 0, years: 1 }, debt: 0, cash: 0, shares: 10 }, { oil: [9, 30, 5, 40], gas: 3 });
    expect(says(dips, 'Flowing wells')).toBe('In year 1 the wells cost $3m more than they bring in. From year 2 they pay again. In year 3 they cost $3.5m more than they bring in, and later years make up for it. Discount each year at 10%, until they stop paying after 6 years.');
  });
  it('output fades even when the cash goes up', () => {
    const r = N.runNav(N.PRODUCERS[0], { oil: [45, 60, 75], gas: 3 }), cash = r.base.rows.map((y) => y.cash);
    expect(cash[2]).toBeGreaterThan(cash[0]); expect(r.base.rows[2].rate).toBeLessThan(r.base.rows[0].rate); expect(says(r, 'Flowing wells')).toContain('next year after running costs, and their output fades from there.');
  });
});

describe('net asset value, in words', () => {
  const well: E.Well = { name: 'Paper', oil: { initial: 1000, decline: 0, b: 0 }, working: 1, royalty: 0.3, severance: { oil: 0.05, gas: 0.05 }, running: { monthly: 100_000 }, cost: 10, years: 1 };
  const company = (areas: Omit<N.DrillArea, 'name' | 'well' | 'keep'>[], price?: number): N.Producer => ({ name: 'Paper', base: { rate: 10_000, mix: { oil: 1, gas: 0, ngl: 0 }, decline: [0.5], taxes: 0.1, perBoe: 10, yearly: 30 }, areas: areas.map((a, i) => ({ name: `Area ${i + 1}`, well, keep: 0.5, ...a })), overhead: { yearly: 5, years: 10 }, debt: 60, cash: 10, shares: 10, price });
  it('how much of it rests on new wells', () => {
    const at = (p: Partial<Parameters<typeof N.navFromParts>[0]>) => N.navFromParts({ flowing: 3000, undrilled: 2000, overhead: 0, netDebt: 1000, shares: 400, ...p });
    hand('a share', at({}).perShare, 10); hand('without new wells', at({}).flowingOnly, 5);
    expect(says(at({}), 'For each share')).toContain('it would be $5.00, so about half of this rests on drilling that has not happened.');
    expect(says(at({ undrilled: 0 }), 'For each share')).toBe('Divide by the diluted shares. None of this rests on new wells.'); expect(says(at({ undrilled: 0 }), 'Everything it owns')).toBe('The flowing wells are all that is counted.');
    hand('owes more than the flowing wells are worth', at({ flowing: 500 }).flowingOnly, -1.25); expect(says(at({ flowing: 500 }), 'For each share')).toContain('Without new wells nothing would be left, so all of this rests on drilling'); // (500 - 1,000) / 400
    expect(says(at({ undrilled: 0, other: [{ name: 'Pipes', value: 10 }] }), 'Everything it owns')).toBe('Add the flowing wells and the rest. No new wells are counted.');
  });
  it('land that opens later than the price is good', () => {
    // It opens in the second year. A well drilled then sells its oil in the third, at $5, so it waits for one more year.
    const r = N.runNav(company([{ locations: 10, perYear: 50, begins: 1 }]), { oil: [70, 70, 5, 70], gas: 3 });
    expect(r.areas[0].rows.map((y) => y.year)).toEqual([3]); expect(says(r, 'Area 1')).toMatch(/^10 wells, drilled in the third year\. The area opens in the second, but a new well would not earn 10% a year until the third, so the places wait\./);
  });
  it('one well', () => {
    const one = N.inventory({ locations: 1, perYear: 10, each: 2 }); hand('a year away', one.value, 1.8181818, 1e-6);
    expect(says(one, 'Worth today')).toBe('The wait is one year. Discounted at 10%, it is worth 90.9% of the $2m it would be if it could be drilled today.');
    const r = N.runNav(company([{ locations: 1, perYear: 10 }]), { oil: 70, gas: 3 }); expect(says(r, 'Area 1')).toMatch(/^1 well, drilled in the first year\. It is worth \$\S+m on the day it is drilled\. Count 50% of that, for wells that disappoint\.$/);
    expect(says(N.runNav(company([{ locations: 30, perYear: 1 }]), { oil: [70, 70, 5], gas: 3 }), 'Area 1')).toMatch(/^1 of the 30 wells gets drilled, in the first year\. After that a new well would not earn 10% a year any more\. It is worth/);
  });
  it('a pace that is not a whole number', () => {
    const r = N.inventory({ locations: 10, perYear: 2.5, each: 5 }); hand('four years', r.value, 39.62332, 1e-5); // 12.5 * 3.169865
    expect(says(r, 'A year of drilling')).toBe('It drills 2.5 wells a year, and each adds $5m on the day it is drilled.'); expect(says(N.runNav(company([{ locations: 10, perYear: 2.5 }]), { oil: 70, gas: 3 }), 'Area 1')).toMatch(/^10 wells, 2\.5 a year, so the last is 4 years away\./);
  });
  it('what a share price pays for, when there is nothing to drill or new wells are worth nothing', () => {
    const none = N.impliedByPrice(company([], 1), { oil: 70, gas: 3 }), idle = N.impliedByPrice(company([{ locations: 30, perYear: 10 }], 15), { oil: 40, gas: 3 });
    hand('the market pays', none.ev, 60); expect(says(none, 'Beyond what this NAV counts')).toMatch(/There are no wells to drill here\. The market pays less than that, so it expects a lower price, or less from these wells\.$/); // $1 * 10m + 60 - 10
    expect(says(idle, 'Left for undrilled wells')).toMatch(/This NAV puts nothing on new wells, so the market expects a higher price or better wells\.$/); expect(says(idle, 'Oil price in the shares')).toMatch(/^With oil at/);
  });
  it('NGLs follow oil when they have no price of their own', () => {
    const p = N.PRODUCERS[0]; expect(says(N.impliedByPrice(p, { oil: 70, gas: 3.5 }), 'Oil price in the shares')).toContain('for good, NGLs moving with it and everything else the same');
    expect(says(N.impliedByPrice(p, { oil: 70, gas: 3.5, ngl: 21 }), 'Oil price in the shares')).toMatch(/for good and everything else the same/);
  });
  it('a price that does not move', () => {
    const r = N.priceLever({ kept: 50, cost: 25, wells: 100, debt: 40, move: 0 }); hand('shares', r.shares, 0);
    expect(r.steps.map((s) => text(s.say))).toEqual(['The price does not move and the cost stays at $25.00 a barrel, so the margin stays at $25.00.', 'The margin is the same, so the wells are worth what they were.', 'The debt stays at $40m. $60m is left for shareholders, as before.']);
  });
});

describe('hedges, quarter by quarter', () => {
  const swap = (price: number, ...volumes: number[]) => ({ hedge: { kind: 'swap', price } as H.Hedge, volumes }), basis = (gap: number, ...volumes: number[]) => ({ hedge: { kind: 'basis', gap } as H.Hedge, volumes });
  const paid = (o: Parameters<typeof H.hedgeBook>[0]) => { const r = H.hedgeBook(o); return { settled: r.settled, say: says(r, 'Paid by the hedges') }; };
  it('a benchmark that went up and a local price that did not', () => {
    const r = paid({ produced: [10], positions: [swap(70, 10)], markets: [80], locals: [65] }); hand('settled', r.settled, -100); // 10m * $10
    expect(r.say).toBe('The hedges settle on the benchmark, and they cost the company money. Its barrels sell at the local price, and that did not rise above the fixed price, so nothing makes up for it.');
    // With the gap fixed at $3 the barrels bring in $72 and the basis swap pays $5: $80 less $3 is $77. So $72 - $10 + $5 is $67, and that is $70 less $3.
    const both = paid({ produced: [10], positions: [swap(70, 10), basis(-3, 10)], markets: [80], locals: [72] }); hand('with the gap closed', both.settled, -50); expect(both.say).toBe('The hedges cost the company money, and its barrels sold for more to make up for it.');
  });
  it('barrels that were never produced, in the quarter that lost money and in another one', () => {
    const other = paid({ produced: [10, 1], positions: [swap(70, 10, 2)], markets: [80, 70] }); hand('all of it on real barrels', other.settled, -100); expect(other.say).toContain('sold for more to make up for it.'); expect(other.say).not.toContain('never produced');
    const same = paid({ produced: [10, 1], positions: [swap(70, 10, 2)], markets: [70, 80] }); hand('half of it on a barrel it never had', same.settled, -20); expect(same.say).toContain('some of the hedged barrels were never produced');
    // $69 is $2 more than the $67 it fixed. On 15m barrels that costs $30m, and only 10m of them were sold for more.
    const gap = paid({ produced: [10], positions: [basis(-3, 15)], markets: [70], locals: [69] }); hand('basis swaps', gap.settled, -30); expect(gap.say).toContain('That does not make up for all of it');
  });
  it('basis swaps are not a hedge on the price', () => {
    const r = H.hedgeBook({ produced: [10], positions: [basis(-3, 15)], markets: [70], locals: [69] });
    expect(says(r, 'Share hedged')).toBe('Compare barrels with a hedge on the price itself with barrels produced. Basis swaps are not in here, because they only fix the local gap.');
    expect(says(r, 'Quarters with too many basis swaps')).toBe('In quarter 1 the basis swaps cover more barrels than the company produced. The extra ones are a bet that the local price falls further behind the benchmark.');
    expect(H.hedgeBook({ produced: [10], positions: [basis(-3, 10)], markets: [70], locals: [62] }).steps.some((s) => s.label.startsWith('Quarters with too many'))).toBe(false);
  });
  it('cover that shrinks and is still full, or only passes production above a cap', () => {
    expect(says(H.hedgeBook({ produced: [10, 10], positions: [swap(70, 20, 11)], markets: [70] }), 'Share hedged')).toMatch(/from 200% in the first quarter to 110% in the last, so every barrel is covered all the way through\.$/);
    expect(says(H.hedgeBook({ produced: [10, 10], positions: [swap(70, 8, 4)], markets: [70] }), 'Share hedged')).toMatch(/from 80% in the first quarter to 40% in the last, so the protection runs out over time/);
    const capped = H.hedgeBook({ produced: [10], positions: [swap(70, 5), { hedge: { kind: 'collar', floor: 60, cap: 90 }, volumes: [6] }], markets: [80] }); hand('only the swap costs', capped.settled, -50); // 5m * $10
    expect(says(capped, 'Quarters with too much hedged')).toBe('In quarter 1 the company hedged more than it produced. If prices rise above the cap it owes money on barrels it never had to sell.');
  });
  it('the premium of a put', () => {
    const at = (market: number) => H.realizedPrice({ volume: 1, hedged: 0.5, hedge: { kind: 'put', floor: 60, premium: 2 }, market });
    hand('below the floor', at(50).average, 54); expect(says(at(50), 'Paid by the hedge')).toBe('The hedge covers 0.5m barrels and pays $10.00 on each. After the premium of $2.00 that is $8.00.'); // 50 + 0.5 * 8
    hand('above it', at(70).average, 69); expect(says(at(70), 'Paid by the hedge')).toBe('The hedge covers 0.5m barrels and pays nothing on them, and each one cost a premium of $2.00.'); // 70 - 0.5 * 2
    const words = (hedge: Exclude<H.Hedge, { kind: 'basis' }>) => H.markToMarket({ hedge, volumes: [1, 1], forwards: [55, 55] }).steps.map((s) => text(s.say)).join(' ');
    expect(words({ kind: 'put', floor: 60, premium: 2 })).toContain('A bank would pay more for these options, because prices can still move.'); expect(words({ kind: 'collar', floor: 60, cap: 80 })).toContain('and ask more for the ones it sold');
  });
  it('a basis swap on too many barrels is a bet on the gap', () => expect(says(H.realizedPrice({ volume: 1, hedged: 1.5, hedge: { kind: 'basis', gap: -3 }, market: 70, local: 69 }), 'Lost on barrels it never had')).toContain('they are a bet on the gap between the local price and the benchmark'));
  it('earnings that do not move, and no hedges', () => {
    expect(says(H.protect({ before: 100, after: 100, share: 0.5, debt: 200 }), 'EBITDAX with hedges')).toBe('The hedges change nothing here.'); expect(says(H.protect({ before: 100, after: 100, share: 0.5, debt: 200 }), 'Paid back by the hedges')).toBe('EBITDAX stays at $100m, so there is nothing for the hedges to pay.');
    const none = H.protect({ before: 100, after: 60, share: 0, debt: 200 }); expect(says(none, 'Paid back by the hedges')).toContain('Nothing is hedged, so nothing comes back.'); hand('debt', step(none, 'Debt to EBITDAX').value, 200 / 60, 1e-9);
  });
});

describe('one well, to the end', () => {
  // 365,000 barrels at $28 bring in $10.22m. The well costs $10m, and sealing it another $0.5m.
  const dear: E.Well = { name: 'Dear', oil: { initial: 1000, decline: 0, b: 0 }, working: 1, royalty: 0, severance: { oil: 0, gas: 0 }, running: { monthly: 0 }, cost: 10, years: 1, plugging: 0.5 };
  it('pays for itself and not for the sealing', () => {
    const r = E.runWell(dear, { oil: 28, gas: 3 }); hand('worth', r.npv, -0.745125, 1e-5); // 10.22 / 12 * 11.40049 - 0.5 / 1.1 - 10
    expect(says(r, 'Net present value')).toContain('With the cost of sealing it, it costs more than it brings back.'); expect(says(r, 'Payback')).toBe('The sales pay for the well after 12 months. Sealing it at the end costs more than what is left over after that.');
  });
  it('names the taxes it pays, and the day it is worth that', () => {
    const w = E.area('delaware').well, now = E.runWell(w, E.EXAMPLE_PRICES), later = E.runWell(w, E.EXAMPLE_PRICES, { after: 24 });
    expect(says(now, 'Cash after running costs')).toMatch(/^Take royalty, production and property tax, and the cost of running the well and moving the oil and gas off sales\./);
    expect(says(E.runWell(dear, { oil: 60, gas: 3 }), 'Cash after running costs')).toMatch(/^Take the cost of running the well off sales\./);
    expect(now.steps.some((s) => s.label === 'Worth today')).toBe(true); expect(says(later, 'Worth on the day it is paid for')).toContain('back to the day the well is paid for, which is 24 months from now');
  });
  it('a curve that starts at its final decline', () => {
    const s = C.working.rate({ initial: 100, decline: 0.3, b: 1, terminal: 0.3 }, 2); hand('two years on', s[1].value, 54.88116, 1e-5); // 100 * e^-0.6
    expect(text(s[0].say)).toBe('The curve starts at its final decline, so nothing eases.');
  });
});

describe('the loan on reserves', () => {
  const pdp = (value: number, keep?: number): L.BaseInput['classes'][number] => ({ category: 'pdp', value, ...(keep === undefined ? {} : { keep }) }), base = (o: L.BaseInput) => L.borrowingBase(o);
  it('flowing wells that count for part of their value, for nothing, or are not there', () => {
    const r = base({ classes: [pdp(100, 0.9), { category: 'pud', value: 400 }] }); hand('base', r.base, 77.142857, 1e-6); // 90 / 70% * 60%
    expect(says(r, 'After the cap')).toBe('Wells that are not flowing can be at most 30% of the total. The flowing wells count for $90m, so that is the other 70%.');
    expect(says(base({ classes: [pdp(0)] }), 'Borrowing base')).toBe('At the bank’s price the flowing wells leave nothing after what they cost to run, so the bank lends nothing.');
    expect(says(base({ classes: [pdp(100, 0)] }), 'Borrowing base')).toBe('The bank counts nothing of what the flowing wells are worth, so it lends nothing.');
    const drilled = base({ classes: [{ category: 'pud', value: 100 }] }); expect(says(drilled, 'Borrowing base')).toBe('No flowing wells stand behind this loan, so the bank lends nothing.'); expect(says(drilled, 'After the cap')).toBe('Wells that are not flowing can be at most 30% of the total. Nothing that flows counts here, so none of the rest does either.');
    expect(says(base({ classes: [pdp(100)], advance: 1 }), 'Borrowing base')).toContain('so nothing is left to cover wells that disappoint');
  });
  it('letters of credit take the line over', () => {
    expect(says(L.liquidity({ base: 200, drawn: 190, letters: 20, cash: 10 }), 'Over the line by')).toMatch(/^What is drawn and the letters of credit come to more than the line now allows\./); // 190 + 20 is 10 over
    expect(says(L.liquidity({ base: 200, drawn: 210, letters: 20, cash: 10 }), 'Over the line by')).toMatch(/^The company owes more than the line now allows\./);
  });
  it('a sale that does not lower the base, and one payment', () => {
    const c = L.cures({ short: 60, cutPerDollar: 0, advance: 1 }), how = (label: string) => c.list.find((x) => x.label === label)!;
    hand('wells to sell', how('Sell some wells').amount, 60); expect(how('Sell some wells').how).toBe('Every dollar sold pays down a dollar of debt and the base stays where it is, so it takes exactly the gap.');
    hand('wells to pledge', how('Pledge more wells').amount, 60); expect(how('Pledge more wells').how).toContain('It lends all of their value, so it takes exactly the gap.'); expect(() => L.cures({ short: 60, over: 1 })).toThrow(/more than one month/);
  });
  it('costs in a class that is worth nothing', () => {
    // Only the flowing wells count: 10m * 75% * $72 = $540m a year, falling 20%, is 540 / (10% + 20%) = $1,800m. At $64.80 it is $1,620m.
    const groups: V.Group[] = [{ category: 'pdp', first: 10, decline: 0.2, keeps: 0.75, perBoe: 0, yearly: 0 }, { category: 'pud', first: 9, decline: 0.35, starts: 2, cost: 5000, keeps: 0.72, perBoe: 12, yearly: 8 }], r = L.redetermine({ groups, spring: 80, fall: 72, drawn: 100 });
    hand('spring', step(r, 'Base in spring').value, 1080, 0.5); hand('fall', step(r, 'Base in fall').value, 972, 0.5); expect(says(r, 'Change in the base')).toContain('The wells that count have no costs here, so the base moves exactly with the price.');
  });
});

describe('reserves', () => {
  it('a class that would lose money', () => {
    const r = V.haircut([{ category: 'pdp', value: 100 }, { category: 'pud', value: -20 }]); hand('to pay for', r.counted, 100);
    expect(says(r, 'What to pay for')).toBe('Add them up. The report itself says $80m, because it also counts the wells that would lose money.'); expect(says(V.haircut([{ category: 'pdp', value: 100 }, { category: 'pud', value: 50 }]), 'What to pay for')).toContain('The report itself says $150m, as if every well were certain');
  });
  it('a report with one class, or with none that is proved', () => {
    const group = (category: V.CategoryId): V.Group => ({ category, first: 9, decline: 0.35, starts: 2, cost: 420, keeps: 0.72, perBoe: 12, yearly: 8 });
    expect(says(V.reserveReport([group('pud')], 70), 'Proved reserves')).toBe('Add up the proved classes. All of these barrels still need new wells.');
    const none = V.reserveReport([group('probable')], 70); expect(says(none, 'Proved reserves')).toBe('There is no proved class in this report.'); expect(says(none, 'PV-10')).toBe('Probable and possible barrels stay out of this number, so nothing is left to count.');
  });
  it('barrels revised up, and cash that would grow for good', () => {
    const r = V.rollForward({ opening: 100, produced: 10, drilled: 20, revised: 5 }); hand('closing', r.closing, 115); expect(says(r, 'Closing reserves')).toContain('add what was drilled and revised up.');
    expect(() => V.fading({ first: 10, decline: -0.05 })).toThrow(/from 0% to below 100%/);
  });
  it('barrels that lose money do not count against the books', () => {
    const none = A.ceilingTest({ book: 1000, value: -100 }), land = A.ceilingTest({ book: 1000, value: -100, unproved: 50 });
    hand('all of the pool', step(none, 'Write-down before tax').value, 1000); hand('nothing under it', step(none, 'The ceiling').value, 0); // 750 / 75%
    hand('all but the land', step(land, 'Write-down before tax').value, 950); hand('the land', step(land, 'The ceiling').value, 37.5); // (750 - 50 * 75%) / 75%
    expect(says(none, 'The ceiling')).toBe('At the SEC price these barrels would lose money, so they are not proved and count as zero.');
  });
  it('one dry hole, and nothing but dry holes', () => {
    const all = (wells: number) => says(A.sideBySide({ wells, each: 10, dry: wells, produced: [1], cash: [5] }), 'Charged at once under successful efforts');
    expect(all(1)).toBe('The only well found nothing. All of that is an expense in the first year.'); expect(all(4)).toBe('All 4 wells found nothing. All of that is an expense in the first year.');
  });
});

describe('power', () => {
  it('power that pays for the fuel and nothing else', () => {
    const s = (variable?: number) => W.sparkSpread({ power: 21, gas: 3, heatRate: 7, ...(variable ? { variable } : {}) }); hand('spread', step(s(2), 'Spark spread').value, 0); // 21 - 7 * 3
    expect(says(s(2), 'Spark spread')).toBe('Power covers the fuel, but not the other $2.00 it takes to run, so the plant stays off.'); expect(says(s(), 'Spark spread')).toBe('Power pays for the fuel and leaves nothing, so there is nothing to gain from running.');
  });
  it('how far the cash can fall', () => {
    const at = (coverage: number) => says(W.debtFor({ cash: 10, coverage, rate: 0.06, years: 15 }), 'Payment the cash can carry');
    expect(at(1.01)).toContain('the cash can fall 1% in a windless or cloudy year'); expect(at(1.0001)).toBe('All of the cash goes to the lender, so one windless or cloudy year breaks the loan.'); // 1 - 1 / 1.01
  });
  it('a price that rises faster than output fades, and still not fast enough', () => {
    // 1.02 * 0.9803 is 0.999906. Fourteen years of that on $8.76m leave $8.7485m, less $1.5m to run it.
    const r = W.renewable({ ...W.EXAMPLE_PROJECT, rises: 0.02, fades: 0.0197 }); hand('the last year of the loan', step(r, 'Cash in the lowest year of the loan').value, 7.24848, 1e-4);
    expect(says(r, 'Cash in the lowest year of the loan')).toMatch(/^The price rises, but not enough to make up for the output that fades, so of the 15 years/);
  });
  it('a loan that costs what the project earns, and wind that never stops', () => {
    // $7.26m a year for 25 years at 6% is worth 7.26 * 12.783356 = $92.807m.
    const even = W.renewable({ ...W.EXAMPLE_PROJECT, fades: 0, credit: { kind: 'none' }, cost: 7.26 * 12.783356 }); hand('return', step(even, 'Return with no loan').value, 0.06, 1e-6);
    expect(says(even, 'Return to the owners')).toBe('The loan costs about what the project earns, so borrowing hardly changes the return.'); expect(() => W.renewable({ ...W.EXAMPLE_PROJECT, factor: 1 })).toThrow(/capacity factor has to be lower/);
  });
});

describe('metrics and deals', () => {
  it('gas that somebody pays to be rid of', () => {
    const r = M.dailySales({ oil: 1000, gas: 10_000 }, { oil: 70, gas: -1 }); hand('in all', step(r, 'Sales in a day').value, 60_000); // 70,000 - 10,000
    expect(says(r, 'Oil')).toBe('1,000 barrels a day at $70.00 each. That is 37.5% of the boe.'); expect(says(M.dailySales({ oil: 1000, gas: 10_000 }, { oil: 70, gas: 3 }), 'Oil')).toMatch(/of the boe and 70% of the money\.$/); // 70,000 of 100,000
  });
  it('a company that owes more than a multiple makes it worth', () => {
    const r = M.valueAt({ netDebt: 900, ebitdax: 150, production: 20_000, proved: 60, oil: 0.5, decline: 0.3, shares: 40 }, { evEbitdax: 4.6, evFlowing: 40_000, evProved: 12, debtEbitdax: null, freeCashYield: null, priceNav: null });
    [-5.25, -2.5, -4.5].forEach((x, i) => hand(r.steps[i].label, r.steps[i].value, x, 1e-9)); for (const s of r.steps) expect(text(s.say)).toMatch(/and it owes \$900m, so nothing is left for the shares\.$/); // 690, 800 and 720 less 900, over 40
  });
  it('cash that comes to exactly what the shares cost, and a decline that new wells did nothing about', () => {
    expect(says(M.multiples({ equity: 1000, netDebt: -1000, ebitdax: 200, production: 20_000, proved: 80 }), 'Enterprise value')).toContain('It holds at least as much cash as all of its shares cost');
    expect(() => M.capitalEfficiency({ spent: 100, start: 50_000, end: 32_500, decline: 0.35 })).toThrow('Production fell by at least the whole decline, so the new wells added nothing.'); // 35% of 50,000 is 17,500
  });
  it('an investor paid all at once', () => {
    // $90m at 15% is $103.5m, and 80% of $129.375m pays that. It gets 10% of the other $10.625m: 104.5625 of 140.
    const r = D.drillCo({ wells: 10, each: 10, pays: 0.9, before: 0.8, after: 0.1, hurdle: 0.15, perYear: 1, cash: [140] }); hand('its share', step(r, 'Share of the cash that goes to the investor').value, 104.5625 / 140, 1e-6);
    expect(says(r, 'Share of the cash that goes to the investor')).toBe('This is over the whole life of the wells. All of the cash comes at the same time, so it gets the same part of the value.');
  });
  it('wells that brought in nothing before closing, and a customer that shipped nothing', () => {
    for (const collected of [[0], [5, -5]]) expect(says(D.closing({ price: 200, collected }), 'Collected by the seller')).toMatch(/The wells have been the buyer’s since then, and after costs they brought in nothing\.$/);
    expect(says(P.promisedVolume({ promised: 100, shipped: 0, fee: 1 }), 'Paid for what it did not ship')).toMatch(/^It promised 100 barrels a day, so it owes the fee on all of them\./);
  });
});
