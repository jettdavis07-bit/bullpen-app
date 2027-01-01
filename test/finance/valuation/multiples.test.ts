import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { valueDcf } from '~/finance/dcf';
import { acrossDebt, applyMultiple, applyPremium, calendarize, compareMultiples, compsTable, controlPremium, dealPremiums, driveMultiple, drivePe, growthChart, ltm, MISMATCH, ntm, PAIRS, precedents, statsOf, twoStage, type Growing, type MetricId, type Peer, type RatioId } from '~/finance/multiples';
import { badWorking, broken, complaint, many, near, sentences } from './helpers';

const TARGET = { claims: { debt: 300, cash: 50 }, stack: { basicShares: 40, options: [{ count: 4, strike: 10 }] } };

describe('which value goes with which number', () => {
  it('puts everything before interest with enterprise value and everything after it with equity value', () => {
    const before: MetricId[] = ['revenue', 'ebitda', 'ebit', 'unleveredCash', 'investedCapital', 'units', 'ebitdar'];
    for (const [id, p] of Object.entries(PAIRS)) expect(p.side, id).toBe(before.includes(id as MetricId) ? 'ev' : 'equity');
    expect(sentences([...Object.values(PAIRS).map((p) => p.why), ...Object.values(MISMATCH)])).toEqual([]);
  });
  it('shows why: the same business with more debt', () => {
    // EBITDA 100, D&A 20, worth 1,000, interest at 6%, tax 25%. With 400 of debt: (80 - 24) * 0.75 = 42 of net income on 600 of equity.
    const { rows, say } = acrossDebt({ ebitda: 100, da: 20, ev: 1000, interestRate: 0.06 }, [0, 400, 990]);
    expect(rows.map((r) => r.evEbitda)).toEqual([10, 10, 10]);
    expect(rows[0]).toMatchObject({ equity: 1000, netIncome: 60, pe: expect.closeTo(16.666667, 6), mixed: 10 });
    expect(rows[1]).toMatchObject({ equity: 600, netIncome: 42, pe: expect.closeTo(14.285714, 6), mixed: 6 });
    expect(say).toContain('goes from 10x to 0.1x');
    expect(acrossDebt({ ebitda: 100, da: 80, ev: 1000, interestRate: 0.06 }, [0, 400]).rows[1]).toMatchObject({ netIncome: -4, pe: null });
    complaint(() => acrossDebt({ ebitda: 100, da: 20, ev: 1000, interestRate: 0.06 }, [0, 1000]));
    complaint(() => acrossDebt({ ebitda: 100, da: 20, ev: 1000, interestRate: 0.06 }, [100]));
    complaint(() => acrossDebt({ ebitda: 0, da: 0, ev: 1000, interestRate: 0.06 }, [0, 100]));
  });
});

describe('the same twelve months', () => {
  it('rolls the last fiscal year forward', () => {
    expect(ltm({ fiscalYear: 400, thisYear: 210, lastYear: 190 }).value).toBe(420);
    expect(ltm({ fiscalYear: -20, thisYear: -5, lastYear: -10 }).value).toBe(-15);
    expect(ltm({ fiscalYear: -20, thisYear: -5, lastYear: -10 }).steps[3].math).toBe('-$20m - $5m + $10m = -$15m');
    complaint(() => ltm({ fiscalYear: NaN, thisYear: 1, lastYear: 1 }));
  });
  it('calendarizes by hand', () => {
    expect(calendarize({ yearEnd: 9, first: 80, second: 100 })).toMatchObject({ value: 85, months: [9, 3] }); // a published example
    expect(calendarize({ yearEnd: 6, first: 200, second: 300 }).value).toBe(250);
    expect(calendarize({ yearEnd: 1, first: 1200, second: 2400 }).value).toBe(2300); // a retailer: one month of the first, eleven of the second
    expect(calendarize({ yearEnd: 12, first: 80, second: 100 })).toMatchObject({ value: 80, months: [12, 0] });
    expect(calendarize({ yearEnd: 12, first: 80, second: 100, target: 6 }).value).toBe(90);
    complaint(() => calendarize({ yearEnd: 13, first: 1, second: 1 }));
    complaint(() => calendarize({ yearEnd: 0, first: 1, second: 1 }));
    complaint(() => calendarize({ yearEnd: 6, first: NaN, second: 1 }));
  });
  it('agrees with laying the months out one by one', () => {
    expect(many('months', 200, (rng) => {
      const yearEnd = rng.int(1, 12), target = rng.int(1, 12), first = rng.float(10, 100), second = rng.float(10, 100);
      // Month 0 is the last month of the first fiscal year. Walk forward to the first target month, then add up the twelve that end there.
      let end = 0;
      while ((yearEnd - 1 + end) % 12 !== target - 1) end++;
      let total = 0;
      for (let m = end - 11; m <= end; m++) total += (m <= 0 ? first : second) / 12;
      const got = calendarize({ yearEnd, first, second, target }).value;
      return near(got, total, 1e-12) ? [] : [`${got} and ${total}`];
    })).toEqual([]);
  });
  it('blends the next twelve months', () => {
    expect(ntm({ passed: 3, thisYear: 100, nextYear: 120 }).value).toBe(105);
    expect(ntm({ passed: 0, thisYear: 100, nextYear: 120 }).value).toBe(100);
    expect(ntm({ passed: 12, thisYear: 100, nextYear: 120 }).value).toBe(120);
    expect(ntm({ passed: 4.5, thisYear: 80, nextYear: 160 }).value).toBe(110); // 7.5 / 12 * 80 + 4.5 / 12 * 160
    complaint(() => ntm({ passed: 13, thisYear: 1, nextYear: 1 }));
  });
});

const peer = (name: string, ev: number, ebitda: number, more: Partial<Peer> = {}): Peer => ({ name, ev, equity: ev, metrics: { ebitda }, ...more });
describe('a peer group', () => {
  it('summarizes the way Excel does', () => {
    expect(statsOf([6, 7, 8, 9, 20])).toEqual({ count: 5, mean: 10, median: 8, high: 20, low: 6, q1: 7, q3: 9 });
    expect(statsOf([1, 2, 3, 4])).toMatchObject({ median: 2.5, q1: 1.75, q3: 3.25 }); // QUARTILE.INC
    expect(statsOf([1, 2, 4, 7, 8, 9, 10, 12])).toMatchObject({ low: 1, q1: 3.5, median: 7.5, high: 12 }); // Microsoft’s own example
    complaint(() => statsOf([]));
  });
  it('finds the one that sticks out and says what it does to the average', () => {
    const c = compsTable([peer('Alder', 800, 100), peer('Birch', 900, 100), peer('Cedar', 1000, 100), peer('Dogwood', 1100, 100), peer('Elm', 3000, 100)], ['ebitda']).columns[0];
    expect(c.values).toEqual([8, 9, 10, 11, 30]);
    expect(c.all).toMatchObject({ mean: 13.6, median: 10, q1: 9, q3: 11 });
    expect(c.kept).toMatchObject({ count: 4, mean: 9.5, median: 9.5, high: 11 });
    expect(c.notes.map((n) => [n.peer, n.kind])).toEqual([[4, 'outlier']]);
    expect(c.notes[0].say).toBe('Elm trades at 30x, and the middle half of the group runs from 9x to 11x. Look for a reason, such as a takeover offer in the share price or a bad year for profit.');
    expect(c.say).toBe('Use the median, 10x. The mean is 13.6x, because Elm pulls it up.');
  });
  it('leaves a tight group and a small group alone', () => {
    expect(compsTable([8, 8.1, 8.2, 8.3, 9.5].map((x, i) => peer(`P${i}`, x * 100, 100)), ['ebitda']).columns[0].notes).toEqual([]);
    const few = compsTable([peer('Alder', 800, 100), peer('Birch', 900, 100), peer('Cedar', 5000, 100)], ['ebitda']).columns[0];
    expect(few.notes).toEqual([]);
    expect(few.say).toBe('Only 3 companies have a number, so look at each one. A middle of so few says little.');
    expect(compsTable([8, 9, 10, 11].map((x, i) => peer(`P${i}`, x * 100, 100)), ['ebitda']).columns[0].say).toBe('The median is 9.5x and the mean is 9.5x. They are close, so either one describes the group.');
  });
  it('works out the likely reason', () => {
    const others = ['Birch', 'Cedar', 'Dogwood', 'Elm'].map((n, i) => peer(n, 900 + 50 * i, 100, { metrics: { ebitda: 100, revenue: 500 }, growth: 0.05 }));
    const why = (p: Partial<Peer>, ev = 3000) => compsTable([peer('Alder', ev, 100, p), ...others], ['ebitda']).columns[0].notes[0].say;
    expect(why({ metrics: { ebitda: 100, revenue: 2000 } })).toContain('Its EBITDA is 5% of revenue, and for the others that is 20%. Dividing by a smaller profit makes the multiple look big.');
    expect(why({ metrics: { ebitda: 100, revenue: 500 }, growth: 0.3 })).toContain('Its revenue grows 30% a year and that of the others grows 5%, so investors pay more for each dollar.');
    expect(why({ metrics: { ebitda: 100, revenue: 500 }, growth: -0.1 }, 300)).toContain('Its revenue shrinks 10% a year and that of the others grows 5%, so investors pay less for each dollar.');
    expect(why({ metrics: { ebitda: 100, revenue: 200 } }, 300)).toContain('If this was an unusually good year, that alone makes the multiple look low.');
    expect(why({}, 300)).toContain('Look for a reason, such as a lawsuit');
  });
  it('has reasons of their own for multiples of sales and of the books', () => {
    // The others are worth 900 to 1,050. Alder is worth 3,000 or 300, so its multiple is far from theirs.
    const why = (id: RatioId, value: number, own: Peer['metrics'], theirs: Peer['metrics']) => {
      const { notes } = compsTable([{ name: 'Alder', ev: value, equity: value, metrics: own }, ...['Birch', 'Cedar', 'Dogwood', 'Elm'].map((name, i): Peer => ({ name, ev: 900 + 50 * i, equity: 900 + 50 * i, metrics: theirs }))], [id]).columns[0];
      expect(notes.map((n) => [n.peer, n.kind])).toEqual([[0, 'outlier']]);
      return notes[0].say;
    };
    // 40 on 100 of book equity is 40%, and 40 on 400 is 10%.
    expect(why('bookEquity', 3000, { bookEquity: 100, revenue: 2000, netIncome: 40 }, { bookEquity: 400, revenue: 2000, netIncome: 40 })).toContain('It makes 40% a year on its book equity, and the others make 10%, so investors pay more for each dollar of it.');
    expect(why('tangibleBook', 300, { tangibleBook: 400, netIncome: 8 }, { tangibleBook: 400, netIncome: 40 })).toContain('It makes 2% a year on its tangible book value, and the others make 10%, so investors pay less for each dollar of it.');
    expect(why('investedCapital', 3000, { investedCapital: 500, ebit: 150 }, { investedCapital: 500, ebit: 50 })).toContain('It makes 30% a year on its invested capital, before tax, and the others make 10%, so investors pay more for each dollar of it.');
    expect(why('revenue', 3000, { revenue: 1000, ebitda: 400 }, { revenue: 1000, ebitda: 100 })).toContain('It keeps 40% of its revenue as EBITDA, and the others keep 10%, so investors pay more for each dollar of it.');
    expect(why('revenue', 300, { revenue: 1000, ebitda: 20 }, { revenue: 1000, ebitda: 100 })).toContain('It keeps 2% of its revenue as EBITDA, and the others keep 10%, so investors pay less for each dollar of it.');
    // With no profit to go by, the size of the books against revenue. Books are not a year’s profit, so nothing is said about one.
    expect(why('bookEquity', 3000, { bookEquity: 100, revenue: 2000 }, { bookEquity: 400, revenue: 2000 })).toContain('Its book equity is 5% of revenue, and for the others that is 20%. Buybacks, old write-offs or a business that needs few assets can leave a small number like that, and dividing by it makes the multiple look big.');
    expect(why('investedCapital', 3000, { investedCapital: 100, revenue: 2000 }, { investedCapital: 400, revenue: 2000 })).toContain('Old write-offs or a business that needs few assets can leave a small number like that');
    expect(why('bookEquity', 300, { bookEquity: 400, revenue: 500 }, { bookEquity: 400, revenue: 2000 })).toContain('Its book equity is 80% of revenue, and for the others that is 20%. That much money behind each dollar of sales tends to earn less, so investors pay less for each dollar of it.');
    // With nothing to go by at all.
    expect(why('bookEquity', 3000, { bookEquity: 400 }, { bookEquity: 400 })).toContain('Look for a reason, such as a takeover offer in the share price or a brand that the books leave out.');
    expect(why('bookEquity', 300, { bookEquity: 400 }, { bookEquity: 400 })).toContain('Look for a reason, such as a lawsuit hanging over it or assets that are worth less than the books say.');
    expect(why('revenue', 3000, { revenue: 1000 }, { revenue: 1000 })).toContain('Look for a reason, such as a takeover offer in the share price or much better margins.');
    expect(why('revenue', 300, { revenue: 1000 }, { revenue: 1000 })).toContain('Look for a reason, such as a lawsuit hanging over it or much thinner margins.');
    // The table knows the margins, or the return, and they are the same. Then those are not worth looking for.
    expect(why('revenue', 3000, { revenue: 1000, ebitda: 100 }, { revenue: 1000, ebitda: 100 })).toContain('It keeps about as much of its revenue as the others do, so look for another reason, such as a takeover offer in the share price or faster growth.');
    expect(why('netIncome', 300, { revenue: 1000, netIncome: 90 }, { revenue: 1000, netIncome: 100 })).toContain('It keeps about as much of its revenue as the others do, so look for another reason, such as a lawsuit hanging over it or slower growth.');
    expect(why('bookEquity', 3000, { bookEquity: 400, netIncome: 40 }, { bookEquity: 400, netIncome: 40 })).toContain('It earns about as much on its book equity as the others do, so look for another reason, such as a takeover offer in the share price or faster growth.');
    // 7% against 10% points the right way and is far from enough.
    expect(why('netIncome', 3000, { revenue: 1000, netIncome: 70 }, { revenue: 1000, netIncome: 100 })).toContain('Its net income is 7% of revenue, and for the others that is 10%. That explains only part of the gap, so look for more, such as a takeover offer in the share price or faster growth.');
    // 15% on the books against 10% is half as much again, and the multiple is 30x against 2.4x: 1.5 is a small part of 12.3.
    expect(why('bookEquity', 3000, { bookEquity: 100, netIncome: 15 }, { bookEquity: 400, netIncome: 40 })).toContain('It makes 15% a year on its book equity, and the others make 10%. That explains only part of the gap, so look for more, such as a takeover offer in the share price or faster growth.');
    expect(why('netIncome', 3000, { revenue: 1000, netIncome: 10 }, { revenue: 1000, netIncome: 20 })).toContain('Its net income is 1% of revenue, and for the others that is 2%. That explains only part of the gap, so look for more, such as a takeover offer in the share price or faster growth.');
  });
  it('compares only with the peers that have the multiple, and gives the reason that explains the most', () => {
    // Price to book of 2x, 1.8x, 2x and 20x. D has no value, so its 30% on the books is not in the group’s middle, which is 10%.
    const book = (name: string, equity: number | undefined, bookEquity: number, netIncome: number, revenue = 500): Peer => ({ name, equity, metrics: { bookEquity, netIncome, revenue } });
    const c = compsTable([book('A', 800, 400, 40), book('B', 900, 500, 45), book('C', 200, 100, 20), book('D', undefined, 100, 30), book('E', 4000, 200, 40)], ['bookEquity']).columns[0];
    expect(c.notes.map((n) => n.say)).toEqual(['There is no figure for the equity value of D.', 'E trades at 20x, and the middle half of the group runs from 1.95x to 6.5x. It makes 20% a year on its book equity, and the others make 10%. That explains only part of the gap, so look for more, such as a takeover offer in the share price or faster growth.']);
    // The return is 1.5 times the group’s, and the books are a tenth of theirs against sales. The second explains 10 of the 15.
    const two = compsTable([book('A', 800, 400, 40, 400), book('B', 800, 400, 40, 400), book('C', 800, 400, 40, 400), book('D', 800, 400, 40, 400), book('E', 3000, 100, 15, 1000)], ['bookEquity']).columns[0];
    expect(two.notes[0].say).toContain('Its book equity is 10% of revenue, and for the others that is 100%. Buybacks, old write-offs');
  });
  it('speaks of past deals as deals', () => {
    const deal = (name: string, ev: number, ebitda: number, more: Partial<Peer> = {}) => peer(name, ev, ebitda, more), four = [deal('Alder', 400, 50), deal('Birch', 600, 80), deal('Cedar', 1000, 200)], of = (...ds: Peer[]) => precedents(ds, ['ebitda']).comps.columns[0];
    expect(of(...four, deal('Dogwood', 1200, 90)).notes[0].say).toBe('Dogwood was bought for 13.3x, and the middle half of the deals runs from 6.88x to 9.33x. Look for a reason, such as two buyers bidding against each other or a bad year for profit.');
    expect(of(deal('Alder', 900, 100), deal('Birch', 1000, 100), deal('Cedar', 1000, 100), deal('Dogwood', 200, 100)).notes[0].say).toContain('Look for a reason, such as an owner who had to sell or a one-off gain in its profit.');
    expect(of(...four).say).toBe('Only 3 deals have a number, so look at each one. A middle of so few says little.');
    expect(of(four[0]).say).toBe('Only one deal has a number, so there is nothing to compare it with.');
    expect(of(deal('Alder', 400, -5)).say).toBe('No deal on the page has a number for EV/EBITDA that means anything.');
    expect(of(...[8, 9, 10, 11].map((x) => deal(`P${x}`, x * 100, 100))).say).toBe('The median is 9.5x and the mean is 9.5x. They are close, so either one describes the deals.');
    const fast = [900, 950, 1000, 1050].map((ev, i) => deal('BCDE'[i], ev, 100, { metrics: { ebitda: 100, revenue: 500 }, growth: 0.05 })), revenue = (ev: number, ebitda: number) => precedents([deal('Alder', ev, ebitda, { metrics: { ebitda, revenue: 500 } }), ...fast], ['revenue']).comps.columns[0].notes[0].say;
    expect(of(deal('Alder', 3000, 100, { metrics: { ebitda: 100, revenue: 500 }, growth: 0.3 }), ...fast).notes[0].say).toContain('Its revenue grows 30% a year and that of the others grows 5%, so the buyer paid more for each dollar.');
    expect([revenue(3000, 300), revenue(3000, 100)].map((s) => String(s).split('. ')[1])).toEqual(['It keeps 60% of its revenue as EBITDA, and the others keep 20%, so the buyer paid more for each dollar of it.', 'It keeps about as much of its revenue as the others do, so look for another reason, such as two buyers bidding against each other or faster growth.']);
  });
  it('writes NM where a multiple means nothing and n/a where there is no figure, and says why', () => {
    const c = compsTable([peer('Alder', 800, -10), peer('Birch', 900, 0), peer('Cedar', -50, 100), { name: 'Dogwood', ev: 900, equity: 900, metrics: {} }, peer('Elm', 900, 100)], ['ebitda', 'netIncome']);
    expect(c.columns[0].values).toEqual([null, null, null, null, 9]);
    expect(c.columns[0].notes.map((n) => n.say)).toEqual(['The EBITDA of Alder is below zero, so its EV/EBITDA means nothing.', 'The EBITDA of Birch is zero, so its EV/EBITDA means nothing.', 'The enterprise value of Cedar is not above zero, so its EV/EBITDA means nothing.', 'There is no figure for the EBITDA of Dogwood.']);
    expect(c.columns[1]).toMatchObject({ all: null, kept: null, say: 'No company in the group has a number for P/E that means anything.' });
    expect(c.table.type === 'table' && c.table.rows.map((r) => r.slice(0, 2))).toEqual([['Alder', 'NM'], ['Birch', 'NM'], ['Cedar', 'NM'], ['Dogwood', 'n/a'], ['Elm', '9.0x'], ['High', '9.0x'], ['75th percentile', '9.0x'], ['Mean', '9.0x'], ['Median', '9.0x'], ['25th percentile', '9.0x'], ['Low', '9.0x']]);
    const note = (...ps: Peer[]) => { const t = compsTable(ps, ['ebitda']).table; return t.type === 'table' && t.note; }, [good, loss, gap] = [peer('Alder', 800, 100), peer('Birch', 800, -10), { name: 'Cedar', ev: 900, metrics: {} }];
    expect([note(good), note(good, loss), note(good, gap), note(good, loss, gap)]).toEqual([undefined, 'NM means the number would not mean anything.', 'n/a means there is no figure.', 'NM means the number would not mean anything, and n/a means there is no figure.']);
    const books = compsTable([{ name: 'Alder', metrics: { bookEquity: -10, ebitda: 50 } }], ['bookEquity', 'ebitda']);
    expect(books.columns.map((x) => x.notes[0].say)).toEqual(['The book equity of Alder is below zero, so its price to book means nothing.', 'There is no figure for the enterprise value of Alder.']);
    expect(books.table.type === 'table' && books.table.rows[0]).toEqual(['Alder', 'NM', 'n/a']);
    complaint(() => compsTable([], ['ebitda']));
  });
  it('uses equity value for P/E and enterprise value for EV/EBITDA', () => {
    const c = compsTable([{ name: 'Alder', ev: 1200, equity: 900, metrics: { ebitda: 150, netIncome: 60, revenue: 800 } }], ['revenue', 'ebitda', 'netIncome']);
    expect(c.columns.map((x) => x.values[0])).toEqual([1.5, 8, 15]);
  });
});

describe('from a multiple to a price', () => {
  it('walks down the bridge for a multiple of EBITDA', () => {
    // 9 * 100 = 900, less 300 plus 50 is 650. With 4m options at $10: 44P - 40 = 650.
    const r = applyMultiple('ebitda', 100, { low: 8, high: 10 }, TARGET);
    expect(r.mid).toEqual({ multiple: 9, ev: 900, equity: expect.closeTo(650, 9), price: expect.closeTo(15.681818, 6) });
    expect([r.low.price, r.high.price]).toEqual([expect.closeTo(13.409091, 6), expect.closeTo(17.954545, 6)]);
    expect(r.label).toBe('EV/EBITDA, 8x to 10x');
    expect(r.steps.map((s) => s.math)).toEqual(['9x * $100m = $900m', '$900m - $300m + $50m = $650m', '$650m / 41.45m = $15.68']);
  });
  it('goes straight to the shares for a P/E', () => {
    // 16 * 40 = 640 for the shares: 44P - 40 = 640. The bridge only gives the enterprise value to compare: 640 + 250.
    const r = applyMultiple('netIncome', 40, { low: 14, mid: 16, high: 18 }, TARGET);
    expect(r.mid).toEqual({ multiple: 16, ev: expect.closeTo(890, 6), equity: 640, price: expect.closeTo(15.454545, 6) });
    expect(r.steps.map((s) => s.label)).toEqual(['Equity value', 'Price per share']);
  });
  it('decides whether a convertible is debt at the price it lands on', () => {
    // 100m shares and $200m of convertible debt at $20, which is 10m shares.
    const to = { stack: { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 20 }] } }, pe = (x: number) => applyMultiple('netIncome', 100, { low: x, high: x }, to).mid, ev = (x: number) => applyMultiple('ebitda', 100, { low: x, high: x }, to).mid;
    expect(pe(15)).toMatchObject({ price: expect.closeTo(15, 9), ev: expect.closeTo(1700, 6) }); // still debt
    expect(pe(24.2)).toMatchObject({ price: expect.closeTo(22, 9), ev: expect.closeTo(2420, 6) }); // 2,420 / 110m
    expect(ev(17)).toMatchObject({ price: expect.closeTo(15, 9), equity: expect.closeTo(1500, 6) });
    expect(ev(24.2)).toMatchObject({ price: expect.closeTo(22, 9), equity: expect.closeTo(2420, 6) });
  });
  it('counts part of a convertible when the value of the shares falls inside its jump', () => {
    // At $20 the 100m shares are worth $2,000m, and the $200m bond as much as its 10m shares. A P/E of 21x gives $2,100m, so $100m of the bond is 5m shares and $100m stays debt.
    // Enterprise value is 2,100 + 100 + 300 - 50 = 2,450, and it is that much all the way from 20x to 22x.
    const to = { claims: { debt: 300, cash: 50 }, stack: { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 20 }] } }, pe = (x: number) => applyMultiple('netIncome', 100, { low: x, high: x }, to);
    expect([20, 21, 22].map((x) => pe(x).mid)).toEqual([{ multiple: 20, ev: 2450, equity: 2000, price: 20 }, { multiple: 21, ev: 2450, equity: 2100, price: 20 }, { multiple: 22, ev: 2450, equity: 2200, price: 20 }]);
    expect([20, 21, 22].map((x) => pe(x).steps[1].math)).toEqual(['$2,000m / 100m = $20.00', '$2,100m / 105m = $20.00', '$2,200m / 110m = $20.00']);
    expect(pe(20).steps[1].say).toBe('Divide by the 100m diluted shares that count at this price.');
    expect(pe(21).steps[1].say).toBe('Divide by the 105m diluted shares that count at this price. That is exactly the conversion price of a convertible, where its holders do as well with shares as with their money back. So 5m of its 10m shares count, and the rest of it stays debt.');
    expect(pe(22).steps[1].say).toContain('So all 10m of its shares count.');
    expect(pe(23.1).mid).toEqual({ multiple: 23.1, ev: expect.closeTo(2560, 9), equity: expect.closeTo(2310, 9), price: expect.closeTo(21, 9) }); // past it: 2,310 / 110m
    expect(applyMultiple('ebitda', 100, { low: 24.5, high: 24.5 }, to).mid).toMatchObject({ equity: 2000, price: 20 }); // the way down from the same 2,450
    expect([20, 21, 22].flatMap((x) => badWorking(pe(x).steps))).toEqual([]);
  });
  it('stops at zero when nothing is left', () => {
    expect(applyMultiple('ebitda', 100, { low: 1, high: 3 }, TARGET).mid).toMatchObject({ equity: -50, price: 0 });
    // With basic shares alone the price is the end of the search itself. 20 times $87m over 50 million shares is $34.80, and it came out as zero once.
    for (let profit = 50; profit < 150; profit++) for (const shares of [30, 50, 70, 90]) expect(applyMultiple('netIncome', profit, { low: 18, mid: 20, high: 22 }, { stack: { basicShares: shares } }).mid.price).toBeCloseTo((20 * profit) / shares, 6);
    expect(applyMultiple('ebitda', 100, { low: 8, high: 10 }).mid).toMatchObject({ equity: 900, price: null });
    complaint(() => applyMultiple('ebitda', -5, { low: 8, high: 10 }, TARGET));
    complaint(() => applyMultiple('ebitda', 100, { low: 10, high: 8 }, TARGET));
    complaint(() => applyMultiple('ebitda', 100, { low: -1, high: 8 }, TARGET));
  });
});

describe('past deals', () => {
  it('measures a premium against three dates', () => {
    const p = dealPremiums({ offer: 45, day: 36, week: 37.5, month: 30 });
    expect([p.day, p.week, p.month, p.runUp]).toEqual([expect.closeTo(0.25, 12), expect.closeTo(0.2, 12), expect.closeTo(0.5, 12), expect.closeTo(0.2, 12)]);
    expect(p.say).toMatch(/^The stock rose 20% in the month before the news\..*one-month premium of 50%/);
    expect(dealPremiums({ offer: 45, day: 30, week: 33, month: 36 }).say).toMatch(/^The stock fell 16\.7%/);
    expect(dealPremiums({ offer: 45, day: 35, week: 35, month: 35 }).say).toMatch(/hardly moved/);
    complaint(() => dealPremiums({ offer: 45, day: 0, week: 35, month: 35 }));
  });
  it('adds up the deals, leaving private targets out of the premiums', () => {
    const r = precedents([{ ...peer('Alder', 900, 100), prices: { offer: 13, day: 10, week: 10, month: 10 } }, { ...peer('Birch', 1100, 100), prices: { offer: 12, day: 10, week: 9.6, month: 10 } }, peer('Cedar', 1000, 100)], ['ebitda']);
    expect(r.comps.columns[0].all).toMatchObject({ count: 3, median: 10 });
    expect(r.premiums!.day).toMatchObject({ count: 2, median: expect.closeTo(0.25, 12) });
    expect(r.premiums!.week.high).toBeCloseTo(0.3, 12);
    expect(precedents([peer('Cedar', 1000, 100)], ['ebitda']).premiums).toBeNull();
  });
  it('puts a premium on a share price, options and all', () => {
    // $39 a share: 40m * 39 = 1,560, and 4m options at $35 are worth 4 * 4 = 16.
    const r = applyPremium(30, { low: 0.1, mid: 0.3, high: 0.4 }, { claims: TARGET.claims, stack: { basicShares: 40, options: [{ count: 4, strike: 35 }] } });
    expect(r.mid).toEqual({ premium: 0.3, price: expect.closeTo(39, 9), equity: expect.closeTo(1576, 9), ev: expect.closeTo(1826, 9) });
    expect(r.low).toMatchObject({ price: expect.closeTo(33, 9), equity: expect.closeTo(1320, 9) }); // options still under water
    complaint(() => applyPremium(0, { low: 0.1, high: 0.4 }, TARGET));
    const under = applyPremium(30, { low: -0.3, mid: -0.2, high: -0.1 }, { stack: { basicShares: 100 } });
    expect(under.steps[0]).toMatchObject({ say: 'Take 20% off today’s price.', math: '$30.00 * (1 - 20%) = $24.00' });
  });
  it('works out what a premium has to earn', () => {
    // 30% of 1,000 is 300. On 1,400 of enterprise value that is 21.4%, and it takes the multiple from 7x to 8.5x. At 7x it needs 42.86 a year.
    const r = controlPremium({ equity: 1000, claims: { debt: 500, cash: 100 }, premium: 0.3, ebitda: 200 });
    expect(r).toMatchObject({ paid: 300, onEv: expect.closeTo(0.2142857, 6), before: 7, after: 8.5, savings: expect.closeTo(42.857143, 6) });
    complaint(() => controlPremium({ equity: 100, claims: { cash: 200 }, premium: 0.3, ebitda: 200 }));
    complaint(() => controlPremium({ equity: 1000, premium: 0.3, ebitda: 0 }));
  });
});

/** The slow way: a business that starts with $1 of EBIT, puts money back in, and pays the rest out, year by year for a very long time. */
function slowly(first: Growing, years: number, then: Growing, rate: number, tax: number): number {
  let ebit = 1, capital = 0, value = 0;
  for (let t = 1; t <= 2500; t++) {
    const now = t <= years ? first : then, after = ebit * (1 - tax), back = (after * now.growth) / now.returns;
    value += (after - back) / (1 + rate) ** t;
    capital += back;
    ebit += (back * now.returns) / (1 - tax); // the new capital earns its return after tax
  }
  return value;
}

describe('what drives a multiple', () => {
  it('gives the textbook numbers', () => {
    // 3% growth at a 12% return puts back a quarter. 0.75 * 0.75 / 0.06 = 9.375, and with D&A at 20% of EBITDA, 7.5.
    expect(driveMultiple({ growth: 0.03, returns: 0.12, rate: 0.09, da: 0.2 })).toMatchObject({ reinvested: 0.25, evEbit: expect.closeTo(9.375, 12), evEbitda: expect.closeTo(7.5, 12) });
    expect(driveMultiple({ growth: 0, returns: 0.12, rate: 0.1 }).evEbit).toBeCloseTo(7.5, 12); // no growth: (1 - t) / r
    expect(drivePe({ growth: 0.04, roe: 0.16, costOfEquity: 0.1 })).toMatchObject({ payout: 0.75, pe: expect.closeTo(12.5, 12) });
    expect(driveMultiple({ growth: 0.03, returns: 0.12, rate: 0.09, da: 0.2 }).steps[1].math).toBe('(1 - 25%) * (1 - 25%) / (9% - 3%) = 9.38x');
    expect(driveMultiple({ growth: -0.03, returns: 0.12, rate: 0.09 }).steps[1].math).toBe('(1 - 25%) * (1 + 25%) / (9% + 3%) = 7.81x');
  });
  it('makes growth worth nothing when it only earns what investors ask for', () => {
    for (const growth of [0, 0.02, 0.05]) expect(driveMultiple({ growth, returns: 0.1, rate: 0.1 }).evEbit).toBeCloseTo(7.5, 9);
    expect(driveMultiple({ growth: 0.05, returns: 0.2, rate: 0.1 }).evEbit).toBeGreaterThan(7.5);
    expect(driveMultiple({ growth: 0.05, returns: 0.07, rate: 0.1 }).evEbit).toBeLessThan(7.5);
  });
  it('agrees with running the business year by year', () => {
    expect(many('drivers', 200, (rng) => {
      const rate = rng.float(0.06, 0.2), tax = rng.float(0, 0.4), then = { growth: rng.float(-0.02, 0.03), returns: rng.float(0.05, 0.3) }, first = { growth: rng.float(-0.05, 0.3), returns: rng.float(0.12, 0.4) }, years = rng.int(1, 20), out: string[] = [];
      const one = driveMultiple({ ...then, rate, tax }).evEbit, slow = slowly(then, 0, then, rate, tax);
      if (!near(one, slow, 1e-7)) out.push(`one stage ${one} and ${slow}`);
      const slowTwo = slowly(first, years, then, rate, tax);
      if (slowTwo > 0) { const two = twoStage({ first, years, then, rate, tax }).evEbit; if (!near(two, slowTwo, 1e-7)) out.push(`two stages ${two} and ${slowTwo}`); }
      if (!near(twoStage({ first: then, years, then, rate, tax }).evEbit, one, 1e-9)) out.push('two equal stages are not one');
      return out;
    })).toEqual([]);
  });
  it('agrees with the DCF', () => {
    // EBIT of 100 next year, growing 8% for five years on a 20% return and then 3% on 12%.
    const flows = [100, 108, 116.64, 125.9712, 136.048896].map((e) => e * 0.75 * (1 - 0.08 / 0.2)), sixth = 100 * 1.08 ** 5 * 0.75 * (1 - 0.03 / 0.12);
    const dcf = valueDcf({ forecast: [...flows, sixth], rate: 0.1, terminal: { growth: 0.03 } }).ev;
    expect(twoStage({ first: { growth: 0.08, returns: 0.2 }, years: 5, then: { growth: 0.03, returns: 0.12 }, rate: 0.1 }).evEbit).toBeCloseTo(dcf / 100, 9);
  });
  it('draws a flat line where the return equals the discount rate', () => {
    const c = growthChart({ growths: [0, 0.05, 0.1, 0.15], returns: [0.06, 0.09, 0.2], years: 10, then: { growth: 0.03, returns: 0.09 }, rate: 0.09 });
    const [low, same, high] = c.series.map((s) => s.values);
    for (const x of same) expect(x).toBeCloseTo(8.333333, 5);
    for (let i = 1; i < 4; i++) { expect(high[i]).toBeGreaterThan(high[i - 1]); expect(low[i]).toBeLessThan(low[i - 1]); }
    expect(c.x).toEqual(['0%', '5%', '10%', '15%']);
  });
  it('explains why one company gets more than another, and the reasons add up', () => {
    const then = { growth: 0.03, returns: 0.12 }, fast = { name: 'Alder Tool', growth: 0.12, returns: 0.25, rate: 0.085, da: 0.15 }, slow = { name: 'Birch Metal', growth: 0.03, returns: 0.1, rate: 0.1, da: 0.35 };
    const r = compareMultiples(fast, slow, { then });
    expect(r.high - r.low).toBeCloseTo(r.reasons.reduce((a, x) => a + x.change, 0), 9);
    expect(r.reasons.map((x) => x.driver).sort()).toEqual(['da', 'growth', 'rate', 'returns']);
    expect(r.reasons.every((x) => x.change > 0)).toBe(true);
    expect(compareMultiples(slow, fast, { then }).reasons.map((x) => x.change)).toEqual(r.reasons.map((x) => expect.closeTo(-x.change, 9)));
    // One difference: all of the gap is that one. No difference: no reasons.
    const one = compareMultiples({ ...slow, name: 'Cedar', growth: 0.08 }, slow, { then });
    expect(one.reasons).toHaveLength(1);
    expect(one.reasons[0].change).toBeCloseTo(one.high - one.low, 9);
    expect(compareMultiples({ ...slow, name: 'Cedar' }, slow, { then }).reasons).toEqual([]);
    // Two differences, by hand: the average of changing one first and changing it second.
    const v = (growth: number, da: number) => twoStage({ first: { growth, returns: 0.1 }, years: 10, then, rate: 0.1, da }).evEbitda, two = compareMultiples({ ...slow, name: 'Cedar', growth: 0.08, da: 0.2 }, slow, { then });
    expect(two.reasons.find((x) => x.driver === 'da')!.change).toBeCloseTo((v(0.03, 0.2) - v(0.03, 0.35) + v(0.08, 0.2) - v(0.08, 0.35)) / 2, 9);
  });
  it('refuses what cannot be', () => {
    complaint(() => driveMultiple({ growth: 0.1, returns: 0.2, rate: 0.1 }));
    complaint(() => driveMultiple({ growth: 0.05, returns: 0.04, rate: 0.1 }));
    complaint(() => driveMultiple({ growth: 0.05, returns: 0, rate: 0.1 }));
    complaint(() => driveMultiple({ growth: 0.05, returns: 0.1, rate: 0.1, tax: 1 }));
    complaint(() => driveMultiple({ growth: 0.05, returns: 0.1, rate: 0.1, da: 1 }));
    complaint(() => drivePe({ growth: 0.05, roe: 0.04, costOfEquity: 0.1 }));
    complaint(() => twoStage({ first: { growth: 0.1, returns: 0.2 }, years: 0, then: { growth: 0.03, returns: 0.12 }, rate: 0.1 }));
    complaint(() => twoStage({ first: { growth: 0.5, returns: 0.05 }, years: 10, then: { growth: 0.03, returns: 0.12 }, rate: 0.1 }));
    complaint(() => compareMultiples({ name: 'Alder', growth: 0.1, returns: 0.2, rate: 0.1, da: 1 }, { name: 'Birch', growth: 0.1, returns: 0.2, rate: 0.1, da: 0.2 }, { then: { growth: 0.03, returns: 0.12 } }));
  });
});

describe('any sensible input', () => {
  const words = (rng: Rng): string[] => {
    const ids: RatioId[] = ['revenue', 'ebitda', 'ebit', 'netIncome', 'bookEquity'], peers = Array.from({ length: rng.int(1, 9) }, (_, i): Peer => ({ name: `Peer ${'ABCDEFGHI'[i]}`, ev: rng.float(-50, 5000), equity: rng.float(10, 5000), growth: rng.chance(0.6) ? rng.float(-0.2, 0.5) : undefined, metrics: Object.fromEntries(ids.filter(() => rng.chance(0.9)).map((id) => [id, rng.float(-20, 800)])) }));
    const comps = compsTable(peers, ids), low = rng.float(0, 12), range = { low, high: low + rng.float(0, 8) }, to = { claims: { debt: rng.float(0, 600), cash: rng.float(0, 200) }, stack: { basicShares: rng.float(5, 200), options: [{ count: rng.float(0, 10), strike: rng.float(1, 60) }], convertibles: rng.chance(0.4) ? [{ principal: rng.float(10, 200), conversionPrice: rng.float(5, 50) }] : [] } };
    const by = applyMultiple(rng.pick(ids), rng.float(1, 300), range, to), prem = applyPremium(rng.float(1, 90), { low: 0.1, high: rng.float(0.1, 0.8) }, to), rate = rng.float(0.06, 0.2), then = { growth: rng.float(-0.02, 0.04), returns: rng.float(0.05, 0.3) }, day = rng.float(5, 50);
    const control = controlPremium({ equity: rng.float(100, 3000), claims: { debt: 100, cash: rng.float(0, 80) }, premium: rng.float(0, 0.8), ebitda: rng.float(5, 400) }), paid = dealPremiums({ offer: rng.float(5, 90), day, week: day * rng.float(0.7, 1.3), month: day * rng.float(0.7, 1.3) });
    const driven = driveMultiple({ ...then, rate, da: rng.float(0, 0.6) }), pe = drivePe({ growth: then.growth, roe: then.returns, costOfEquity: rate }), staged = twoStage({ first: { growth: rng.float(-0.05, 0.25), returns: rng.float(0.2, 0.5) }, years: rng.int(1, 15), then, rate, da: rng.float(0, 0.6) });
    const side = (name: string) => ({ name, growth: rng.float(-0.03, 0.2), returns: rng.float(0.08, 0.4), rate: rng.float(0.06, 0.14), da: rng.float(0, 0.6) }), against = compareMultiples(side('Alder Tool'), side('Birch Metal'), { then });
    const cal = calendarize({ yearEnd: rng.int(1, 12), first: rng.float(-50, 900), second: rng.float(-50, 900) }), next = ntm({ passed: rng.int(0, 12), thisYear: rng.float(1, 900), nextYear: rng.float(1, 900) }), last = ltm({ fiscalYear: rng.float(-50, 900), thisYear: rng.float(-50, 900), lastYear: rng.float(-50, 900) });
    return [
      ...broken([comps, by, prem, control, paid, driven, pe, staged, against, cal, next, last]),
      ...sentences([...comps.columns.flatMap((c) => [c.say, ...c.notes.map((n) => n.say)]), paid.say, ...against.reasons.map((r) => r.why)]),
      ...badWorking([by, prem, control, paid, driven, pe, staged, cal, next, last].flatMap((r) => r.steps)),
    ];
  };
  it('gives finite numbers and clean words', () => { expect(many('anything', 250, words)).toEqual([]); });
});
