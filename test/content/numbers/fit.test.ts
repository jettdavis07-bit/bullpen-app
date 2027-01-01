/**
 * The sums inside the fit answers. The stories are made up, but the numbers in them still have to agree with each other,
 * because an interviewer adds them up. Each test starts from the inputs and checks that the answer says the result.
 */
import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { questions as story } from '~/content/questions/fit/story';
import { questions as why } from '~/content/questions/fit/why';
import { questions as behav } from '~/content/questions/fit/behav';
import { questions as deals } from '~/content/questions/fit/deals';
import { questions as markets } from '~/content/questions/fit/markets';
import { questions as curve } from '~/content/questions/fit/curve';
import { questions as ask } from '~/content/questions/fit/ask';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...story, ...why, ...behav, ...deals, ...markets, ...curve, ...ask];
/** 9520 -> "$9,520". */
const usd = (v: number, d = 0): string => `$${v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
/** 480 -> "$480 million", the way it is said out loud; 480 -> "$480m" the way it is written. */
const said = (v: number): string => `$${Math.round(v * 100) / 100} million`, m = (v: number): string => `${usd(v)}m`;
const round = (v: number, d = 0): number => Math.round(v * 10 ** d) / 10 ** d;
const pct = (v: number, d = 0): string => `${round(v * 100, d)}%`;

describe('every fit answer', () => {
  it('says that it belongs to a student we made up', () => {
    for (const q of all) expect(q.full.startsWith('One student’s version'), `${q.id} should start by saying whose answer it is`).toBe(true);
  });
  it('says so when the firm or the companies are made up too', () => {
    for (const id of ['fit.why-02', 'fit.deals-01', 'fit.deals-02', 'fit.deals-03', 'fit.deals-04', 'fit.deals-05', 'fit.deals-07', 'fit.markets-01', 'fit.markets-02', 'fit.markets-05', 'fit.markets-06', 'fit.markets-07', 'fit.ask-04']) expect(partOf(all.find((q) => q.id === id)!, 'full') + partOf(all.find((q) => q.id === id)!, 'follow'), id).toMatch(/made[- ]up|we made up/);
  });
});

describe('fit.story', () => {
  it('07: the pressure washing business', () => {
    const jobs = 68, average = 140, costs = 2700, sales = jobs * average, left = sales - costs, hours = 400, wage = 15;
    // Half the season at the old average and half at the new one gives the average for the summer.
    expect((jobs / 2) * 125 + (jobs / 2) * 155).toBe(sales);
    says(all, 'fit.story-07', {
      short: ['68 jobs at an average of $140', `about ${usd(round(sales, -2))} of sales`, usd(costs), `kept the other ${usd(round(left, -2))}`, 'from $125 to $155'],
      full: [usd(sales), usd(costs), usd(left)],
      follow: [`kept ${pct(left / sales)} of sales`, `at $15 an hour that’s ${usd(hours * wage)}`, `made about ${usd(round(left - hours * wage, -2))}`],
    });
  });
  it('08: the grocery chain, from the cash flows up', () => {
    // A five-year forecast that gives the student's numbers: 8% discount rate, $156m of net debt, 20 million shares.
    const flows = [52, 54, 56, 58, 60], rate = 0.08, debt = 156, shares = 20;
    const value = (g: number): { share: number; tv: number } => {
      const near = flows.reduce((a, f, i) => a + f / (1 + rate) ** (i + 1), 0), tv = (60 * (1 + g)) / (rate - g) / (1 + rate) ** 5;
      return { share: (near + tv - debt) / shares, tv: tv / (near + tv) };
    };
    const low = Math.round(value(0.015).share), mid = Math.round(value(0.02).share), high = Math.round(value(0.025).share);
    expect([low, mid, high]).toEqual([35, 38, 41]);
    expect(value(0.02).tv).toBeGreaterThan(0.74); expect(value(0.02).tv).toBeLessThan(0.77);
    says(all, 'fit.story-08', { short: [`$${mid} a share`, 'Three quarters', 'half a point', `about $${high - mid}`, `$${low} to $${high}`], full: [`1.5% | $${low}`, `2.0% | $${mid}`, `2.5% | $${high}`] });
    expect(low).toBeGreaterThan(31); // "Even my low end was above the price"
  });
  it('09: the filters', () => {
    const gap = 23 - 18, shops = 2, saved = 4000;
    expect(saved / gap / shops).toBe(400); // filters a shop buys in a year: about eight a week, which is believable
    says(all, 'fit.story-09', { short: ['$23', '$18', `about ${usd(saved)} a year`] });
  });
});

describe('fit.why', () => {
  it('05: the producer that stops drilling', () => {
    const now = 10_000, decline = 0.3, next = now * (1 - decline);
    says(all, 'fit.why-05', { full: ['10,000 barrels a day', '30%', `${next.toLocaleString('en-US')} a day next year`, `${(now - next).toLocaleString('en-US')} barrels a day from new wells`] });
  });
});

describe('fit.behav', () => {
  it('01: more answers than they needed', () => expect(164).toBeGreaterThan(150));
  it('02: fourteen of sixteen', () => says(all, 'fit.behav-02', { short: ['Sixteen units', 'Fourteen of us'], follow: ['the two who didn’t sign'] }));
  it('05: enough meals', () => { expect(3 * 40).toBe(120); says(all, 'fit.behav-05', { short: ['120-person', 'Three restaurants', 'forty meals each'] }); expect(8 - 5).toBe(1 + 2); });
  it('07: swapped digits differ by a multiple of nine', () => {
    for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (const place of [1, 10, 100, 1000]) expect(Math.abs((10 * a + b) * place - (10 * b + a) * place) % 9).toBe(0);
    const gap = 42_500 - 24_500;
    says(all, 'fit.behav-07', { short: ['$24,500', '$42,500'], full: [`${usd(gap)}, which is 9 times ${usd(gap / 9)}`] });
  });
  it('08: three nights at the coffee stand', () => {
    const nights = [61, 58, 25], mean = nights.reduce((a, b) => a + b, 0) / 3;
    expect(mean).toBeGreaterThan(40);
    says(all, 'fit.behav-08', { short: ['$40 an hour', '$61 an hour, then $58', '$25'], full: [`Average | ${usd(mean)}`] });
  });
});

/** Alder Foods buys Juniper Snacks. One set of inputs for deals 01, 02 and 05. */
const juniper = { price: 480, ebitda: 40, savings: 12, trades: 10, shares: 16, before: 25, offer: 30 }, alder = { equity: 2000, debt: 500, ebitda: 250 };
describe('fit.deals', () => {
  const alone = juniper.trades * juniper.ebitda, extra = juniper.price - alone;
  it('the three questions about this deal use the same deal', () => {
    expect(juniper.shares * juniper.offer).toBe(juniper.price); // no debt at Juniper, so the price of the shares is the price of the business
    expect(juniper.shares * juniper.before).toBe(alone);
    expect(juniper.shares * (juniper.offer - juniper.before)).toBe(extra);
  });
  it('01: the multiple and the debt', () => {
    const debt = alder.debt + juniper.price, ebitda = alder.ebitda + juniper.ebitda;
    says(all, 'fit.deals-01', {
      short: [said(juniper.price), `${juniper.price / juniper.ebitda} times EBITDA`, `${said(juniper.savings)} a year`, `more like ${round(juniper.price / (juniper.ebitda + juniper.savings))} times`, `from ${alder.debt / alder.ebitda} times EBITDA to about ${round(debt / ebitda, 1)}`],
      follow: [said(alder.debt), said(alder.ebitda), said(juniper.price), said(juniper.ebitda), `${said(debt)} on ${said(ebitda)}, or about ${round(debt / ebitda, 1)}`],
    });
  });
  it('02: what the savings have to be', () => {
    const worth = juniper.savings * juniper.trades, needed = extra / juniper.trades, most = alone + worth;
    expect(needed / juniper.savings).toBeCloseTo(2 / 3, 10);
    says(all, 'fit.deals-02', {
      ask: [`${juniper.price / juniper.ebitda} times EBITDA`, `trade at ${juniper.trades}`],
      short: [`worth ${said(alone)} on its own`, `paid ${said(extra)} extra`, `worth ${said(worth)}`, `about two thirds of it, ${said(needed)} a year`],
      full: [`10 × $40m | ${m(alone)}`, `Price paid | ${m(juniper.price)}`, `Extra | ${m(extra)}`, `10 × $12m | ${m(worth)}`, `$80m ÷ 10 | ${m(needed)} a year`],
      points: [m(extra), `${m(needed)} a year`], follow: [`${said(most)} to them, or ${most / juniper.ebitda} times`, said(500)], options: [`at least ${m(needed)} a year`, `the extra ${m(extra)}`, `about ${pct(12 / 10 - 1)}`],
    });
    expect(500).toBeLessThan(most); expect(500).toBeGreaterThan(juniper.price);
  });
  it('03: estimating a private multiple', () => {
    const price = 90, sales = 75, low = sales * 0.12, high = sales * 0.15, thin = sales * 0.08;
    says(all, 'fit.deals-03', {
      short: [said(price), said(sales), `${round(price / sales, 1)} times sales`, '12% to 15%', `$${round(low)} to $${round(high)} million`, `from ${round(price / high)} to ${round(price / low)} times`],
      full: [`${m(price)} price | ${price / sales} times sales`, `${round(price / high)} to ${round(price / low)} times EBITDA`],
      follow: ['8%', `${said(thin)} of EBITDA and they paid ${price / thin} times`], options: ['8 to 10 times'],
    });
  });
  it('05: a 6% fall in dollars', () => {
    const fall = 0.06 * alder.equity, market = 0.02 * alder.equity, gap = 30 - 29.1;
    expect(fall).toBeGreaterThan(extra);
    says(all, 'fit.deals-05', {
      ask: ['$2 billion', '6%'], short: [`${said(fall)}, and the whole premium was only about ${said(extra)}`], full: [`$2,000m = ${m(fall)}`, `down 2%, then ${m(market)} of the ${m(fall)}`], points: [m(fall)],
      follow: [`The ${Math.round(gap * 100)} cents is about ${pct(gap / 29.1)}`, `${said(juniper.savings)} a year of them. At ${juniper.trades} times, that’s worth ${said(juniper.savings * juniper.trades)}, against ${said(extra)}`],
    });
  });
});

/** Lindale Elevator, one set of inputs for markets 01 to 03. */
const lindale = { price: 17.5, shares: 40, debt: 200, ebitda: 100 };
describe('fit.markets', () => {
  const perShare = (ebitda: number, multiple: number): number => (ebitda * multiple - lindale.debt) / lindale.shares;
  const good = perShare(100, 11), bad = perShare(85, 9);
  it('01: from EBITDA to a price', () => {
    expect((lindale.price * lindale.shares + lindale.debt) / lindale.ebitda).toBe(9);
    expect(0.7 * 12 + 0.3 * 8.5).toBeCloseTo(11, 0);
    expect(round(0.7 * 12 + 0.3 * 8.5, 1)).toBeGreaterThanOrEqual(10.9);
    says(all, 'fit.markets-01', { short: [usd(lindale.price, 2), usd(good, 2), '9 times EBITDA', '70%'], full: ['EBITDA | $100m', `At 11 times | ${m(1100)}`, '($200m)', `Left for shareholders | ${m(good * lindale.shares)}`, `40m shares | ${usd(good, 2)}`], options: [usd(lindale.price, 2), usd(good, 2)] });
  });
  it('02: and what it is worth if it goes badly', () => {
    says(all, 'fit.markets-02', {
      short: ['from $100 million to $85 million', `a $${round(bad)} stock`, `risking $${(lindale.price - round(bad)).toFixed(2)} to make $${good - lindale.price}`],
      full: ['$100m | $85m', '11x | 9x', `${m(good * lindale.shares)} | ${m(bad * lindale.shares)}`, `${usd(good, 2)} | ${usd(bad, 2)}`, `${usd(good - lindale.price, 2)} | ($${(lindale.price - bad).toFixed(2)})`],
      follow: [`$${(Math.round(lindale.price * 0.85 * 10) / 10).toFixed(2)} than it was at $17.50`],
    });
  });
  it('03: too small for a big fund', () => {
    const cap = lindale.price * lindale.shares, buy = 0.01 * 50_000;
    expect(buy / cap).toBeGreaterThan(0.7);
    says(all, 'fit.markets-03', { short: [said(cap)], full: ['$50bn', '1%', m(buy), 'more than 70%'] });
  });
  it('05: two points more on half the price', () => says(all, 'fit.markets-05', { short: ['$100 million', 'borrowing half', `another ${said(100 * 0.5 * 0.02)} of interest`] }));
  it('06: more gyms than sales', () => {
    says(all, 'fit.markets-06', { short: ['20%', '30%', `about ${pct(1 - 1.2 / 1.3)} less`], full: [`you have lost $${30 - 10}`] });
  });
  it('07: a good quarter and a weaker year ahead', () => {
    const multiple = 20, before = 2 * multiple, after = 1.84 * multiple;
    expect(1 - after / before).toBeCloseTo(0.08, 12);
    says(all, 'fit.markets-07', { ask: [pct(1 - after / before)], short: [`$${before}`, usd(after, 2), 'your 8%'], full: [`Price | ${usd(before, 2)} | ${usd(after, 2)}`, `about $${round(1.84 * 18)}`] });
  });
});

describe('fit.curve', () => {
  it('04: the calls nobody returned', () => { expect(19 - 7).toBe(12); says(all, 'fit.curve-04', { short: ['19 people', 'seven called back'], full: ['19 calls', 'ignored twelve times'] }); });
  it('05: the vending machines', () => {
    const month = 720, sold = 17_000, offer = 13_000, asked = 21_000;
    expect((offer + asked) / 2).toBe(sold);
    expect(offer / month / 12).toBeCloseTo(1.5, 1);
    says(all, 'fit.curve-05', { short: [`about ${usd(month)} a month`, usd(sold), 'about two years of profit'], full: [`${round(sold / month, 1)} months`], follow: [usd(offer), 'about a year and a half', usd(asked)] });
    expect(round(sold / month / 12)).toBe(2);
  });
  it('07: evenings since September', () => {
    // Three a week, 30 done: ten weeks, so an interview in the middle of November or later.
    expect(30 / 3).toBe(10); expect(2 * 4).toBe(8);
    says(all, 'fit.curve-07', { short: ['three evenings a week', '30 so far'], full: ['Two evenings a week', 'After four weeks', 'We’ve done eight so far'] });
  });
});

describe('fit.ask', () => {
  it('05: $10 million more depreciation at a 25% tax rate', () => says(all, 'fit.ask-05', { follow: ['25% tax rate', `${said(10)} more of it leaves you with ${said(10 * 0.25)} more cash`] }));
});
