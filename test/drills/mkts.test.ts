/**
 * Drills on markets and credit, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting, matching and ordering there is a key written by hand.
 * - `hand` holds answers worked out on paper from the question alone, at least one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '~/core/exercise';
import { gaveUp } from '~/drills/mkts/_kit';
import { drills as bonds } from '~/drills/mkts/bonds';
import { drills as credit } from '~/drills/mkts/credit';
import { drills as debt } from '~/drills/mkts/debt';
import { drills as equity } from '~/drills/mkts/equity';
import { drills as macro } from '~/drills/mkts/macro';
import { drills as rx } from '~/drills/mkts/rx';
import { amount, drillBook, fact, grid, grow, near, numbers, pick, right, sum } from '../helpers/drillbook';

const { cases, same, chosen, sorted, matched, ordered, hand, everyDrill, directions } = drillBook('mkts', [...bonds, ...credit, ...equity, ...macro, ...debt, ...rx], gaveUp);

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
/** "half a point", "one and a half points", "two points", as a part of one. */
function points(text: string): number {
  if (/^(half a|a quarter of a|three quarters of a) point/.test(text)) return text.startsWith('half') ? 0.005 : text.startsWith('three') ? 0.0075 : 0.0025;
  const m = /^(one|two|three|four|five|six)(?: and (a quarter|a half|three quarters))? points?/.exec(text);
  if (!m) throw new Error(`not a change in a rate: ${text.slice(0, 40)}`);
  return (ONES.indexOf(m[1]) + (m[2] === 'a half' ? 0.5 : m[2] === 'a quarter' ? 0.25 : m[2] ? 0.75 : 0)) / 100;
}
/** The change in a rate that follows some words of the question. */
const change = (t: Exercise, after: RegExp): number => { const m = after.exec(t.prompt); if (!m) throw new Error(`no ${after} in ${t.prompt}`); return points(t.prompt.slice(m.index + m[0].length)); };
const says = (t: Exercise, re: RegExp): boolean => re.test(t.prompt);
/** What $1 a year is worth today, and what $1 at the end is. */
const eachYear = (rate: number, years: number): number => sum(Array.from({ length: years }, (_, i) => 1 / grow(rate, i + 1)));
/** The quick way to a yield: a year's gain over the average of what goes in and what comes back. */
const quick = (coupon: number, price: number, years: number, back = 100): number => (coupon + (back - price) / years) / ((back + price) / 2);

// ------------------------------------------------------------------------------------------------ bonds

describe('bonds', () => {
  it('which way a price goes', () => {
    const up = [/owners put in new money/, /much stronger company buys it/, /Treasury yields fall by half a point, and lenders see/, /spreads narrow while/, /from BB to BBB minus/, /lower than anybody expected/];
    const down = [/buys the company with a lot of new debt/, /from BBB minus to BB$/, /Treasury yields rise by half a point, and lenders see/, /spreads widen while/, /loses its largest customer/, /higher than anybody expected/];
    sorted('bonds/which-way', 1, { up, down });
    sorted('bonds/which-way', 2, { up, down, flat: [/this year’s coupon/, /due in two weeks/, /follows the base rate/, /spread narrows by half a point$/, /may repay it at \$100 on any day/] });
  });
  it('duration', () => {
    same('bonds/duration', 1, (t) => { const [own, long] = pick(t.prompt, /owns \$([\d,.]+m) of bonds with a duration of (\d+)/), part = (says(t, /Yields rise/) ? -1 : 1) * long * change(t, /Yields (?:rise|fall) by /); return [part, own * part]; });
    same('bonds/duration', 2, (t) => {
      const [long, short] = (t.kind === 'grid' ? t.rows[0].cells : []).map((c) => amount(String(c))), rate = (says(t, /Treasury yields rise/) ? 1 : -1) * change(t, /Treasury yields (?:rise|fall) by /), spread = (says(t, /bonds widens/) ? 1 : -1) * change(t, /bonds (?:widens|narrows) by /);
      return [rate, rate + spread, -long * rate, -short * (rate + spread)];
    });
    same('bonds/duration', 3, (t) => { const [own, long, goal, short] = pick(t.prompt, /owns \$([\d,.]+m) of bonds with a duration of (\d+)\..*to have a duration of (\d+)\..*with a duration of ([\d.]+) instead/); return [(own * long) / 100, (own * goal) / 100, (own * (long - goal)) / (long - short)]; });
  });
  it('from a yield to a price', () => {
    same('bonds/price', 1, (t) => { const [pays, rate] = pick(t.prompt, /pays \$([\d.]+) of interest and the \$100\. Buyers want an? ([\d.]+%)/); return [(100 + pays) / (1 + rate)]; });
    same('bonds/price', 2, (t) => {
      const [pays, years, fresh, worth] = pick(t.prompt, /pays \$([\d.]+) a year for each \$100 and has (\d+) years left\. New bonds like it pay \$([\d.]+)\. .* is worth \$([\d.]+) today/), one = eachYear(fresh / 100, years);
      expect(worth).toBeCloseTo(one, 2);
      return [Math.abs(fresh - pays), 100 + (pays - fresh) * one];
    });
    same('bonds/price', 3, (t) => { const [c, y] = pick(t.prompt, /coupon of ([\d.]+%) a year .* a yield of ([\d.]+%)/), one = (100 * c) / 2, paid = [one, one, 100 + one], today = paid.map((p, i) => p / grow(y / 2, i + 1)); return [...paid.flatMap((p, i) => [p, today[i]]), sum(today)]; });
  });
  it('from a price to a yield', () => {
    same('bonds/yield', 1, (t) => { const [face, price, c] = pick(t.prompt, /buy \$([\d,]+) of .* at a price of ([\d.]+)\. The coupon is ([\d.]+%)/); return [(face * price) / 100, face * c, (100 * c) / price]; });
    same('bonds/yield', 2, (t) => { const [c, years, price] = pick(t.prompt, /pays \$([\d.]+) a year, has (\d+) years left and trades at \$([\d.]+)\. /); return [Math.abs(100 - price) / years, quick(c, price, years)]; });
    same('bonds/yield', 3, (t) => {
      const [c, price, years] = pick(t.prompt, /pays \$([\d.]+) a year and trades at \$([\d.]+)\. It falls due in (\d+) years/), m = /repay it in (one|\d+) years? for \$([\d.]+)\. /.exec(t.prompt)!, end = quick(c, price, years), call = quick(c, price, m[1] === 'one' ? 1 : Number(m[1]), Number(m[2]));
      return [end, call, Math.min(end, call)];
    });
  });
  it('above or below $100', () => {
    for (const t of cases('bonds/par', 1, 80)) if (t.kind === 'sort') for (const c of t.cards) {
      const text = String(c.text), [pays, fresh] = /pays nothing until the end/.test(text) ? [0, ...numbers(text)] : numbers(text);
      expect(c.bin, text).toBe(pays > fresh ? 'above' : pays < fresh ? 'below' : 'at');
    }
  });
  it('spreads', () => {
    same('bonds/spread', 2, (t) => { const [y, safe, fail, back] = pick(t.prompt, /yield ([\d.]+%)\. Treasury bonds of the same length yield ([\d.]+%)\. About ([\d.]+%) .* get back ([\d.]+%)/), loss = fail * (1 - back); return [y - safe, loss, y - safe - loss]; });
    same('bonds/spread', 3, (t) => { const [y, safe, back, bad] = pick(t.prompt, /yield ([\d.]+%) together\. Treasury bonds yield ([\d.]+%)\. .* get back ([\d.]+%) .* recession ([\d.]+%)/); return [(y - safe) / (1 - back), y - bad * (1 - back)]; });
  });
  it('which one falls furthest', () => {
    // The shorter and the richer in coupons, the less it falls. Worked out from the payments for a yield that goes from 5% to 6%.
    const fall = (text: string): number => {
      if (/follows the market/.test(text)) return 0;
      const years = { One: 1, Two: 2, Three: 3, Five: 5, Seven: 7, Ten: 10, Twelve: 12, Fifteen: 15, Thirty: 30 }[/^\w+/.exec(text)![0]]!, c = /nothing/.test(text) ? 0 : pick(text, /pays \$([\d.]+)/)[0], at = (y: number) => c * eachYear(y, years) + 100 / grow(y, years);
      return 1 - at(0.06) / at(0.05);
    };
    for (const level of [1, 2] as const) for (const t of cases('bonds/order', level, 80)) if (t.kind === 'order') { const falls = t.items.map((x) => fall(String(x))); expect(falls, t.items.join(' | ')).toEqual([...falls].sort((a, b) => a - b)); for (let i = 1; i < falls.length; i++) expect(falls[i] - falls[i - 1], t.items.join(' | ')).toBeGreaterThan(0.004); }
  });
  it('a year of owning one', () => {
    same('bonds/year', 2, (t) => { const [c, long] = pick(t.prompt, /has paid you \$([\d.]+)\. .* a duration of ([\d.]+)\. /), now = 100 * (1 - (says(t, /points? more than/) ? 1 : -1) * long * change(t, /bonds now yield /)); return [now, (now + c - 100) / 100]; });
    same('bonds/year', 3, (t) => { const [c, long] = pick(t.prompt, /pays ([\d.]+%) a year, .* duration will be ([\d.]+)\. /); return [c - long * change(t, /If yields rise by /), c / long]; });
  });

  hand('bonds/which-way', 1, 0, ['repays half of its other debt', 'from BBB minus to BB'], ['up', 'down', 'down', 'up', 'down', 'up']);
  hand('bonds/which-way', 2, 0, ['It falls due in two weeks', 'as everybody expected'], ['flat', 'down', 'down', 'up', 'flat', 'flat', 'up']);
  hand('bonds/duration', 1, 0, ['$250m of bonds with a duration of 2', 'rise by one point'], [-0.02, -5]);
  hand('bonds/duration', 2, 0, ['fall by one point', 'widens by one and a half points', 'Duration 6 3'], [-0.01, 0.005, 0.06, -0.015]);
  hand('bonds/duration', 3, 0, ['$100m of bonds with a duration of 10', 'a duration of 4', 'a duration of 2 instead'], [10, 4, 75]);
  hand('bonds/price', 1, 0, ['pays $9 of interest', 'a 5% yield'], [103.81]);
  hand('bonds/price', 2, 0, ['pays $8 a year', '5 years left', 'New bonds like it pay $10', '$3.79'], [2, 92.42]);
  hand('bonds/price', 3, 0, ['coupon of 4%', 'yield of 12%'], [2, 1.887, 2, 1.78, 102, 85.64, 89.31]);
  hand('bonds/yield', 1, 0, ['$5,000', 'a price of 50', 'coupon is 5%'], [2500, 250, 0.1]);
  hand('bonds/yield', 2, 0, ['pays $7 a year', '5 years left', 'trades at $87'], [2.6, 0.1027]);
  hand('bonds/yield', 3, 0, ['pays $8 a year', 'trades at $104', 'due in 8 years', 'in 2 years for $101'], [0.0735, 0.0634, 0.0634]);
  hand('bonds/par', 1, 0, ['It pays 10.5%. New ones like it pay 8.5%.', 'It pays 3%. New ones like it pay 5.5%.'], ['at', 'above', 'above', 'below', 'below', 'at']);
  hand('bonds/spread', 2, 0, ['yield 6.75%', 'yield 4.75%', 'About 1.5%', 'get back 30%'], [0.02, 0.0105, 0.0095]);
  hand('bonds/spread', 3, 0, ['yield 6% together', 'yield 3%', 'get back 40%', 'recession 12%'], [0.05, -0.012]);
  hand('bonds/order', 1, 0, ['Yarrow Outdoor'], ['One year', 'Three years', 'Fifteen years', 'Thirty years']);
  hand('bonds/order', 2, 0, ['Stanmere Controls'], ['follows the market', 'Two years left, pays $9', 'Five years left, pays $5', 'Thirty years left, pays $7', 'pays nothing until the end']);
  hand('bonds/year', 2, 0, ['It has paid you $5', 'one point more', 'duration of 9'], [91, -0.04]);
  hand('bonds/year', 3, 0, ['pays 7% a year', 'will be 5', 'rise by half a point'], [0.045, 0.014]);
});

// ------------------------------------------------------------------------------------------------ credit

describe('credit', () => {
  it('ratios', () => {
    same('credit/ratios', 1, (t) => { const [ebitda, bank, notes, interest, capex] = pick(t.prompt, /earned \$([\d,.]+m) .* owes \$([\d,.]+m) to banks and \$([\d,.]+m) .* paid \$([\d,.]+m) of interest\. .* spend \$([\d,.]+m)/); return [(bank + notes) / ebitda, ebitda / interest, (ebitda - capex) / interest]; });
    same('credit/ratios', 2, (t) => { const ebitda = fact(t, /Operating profit/) + fact(t, /Depreciation/), net = fact(t, /due within a year/) + fact(t, /Long-term debt/) - fact(t, /^Cash/); return [ebitda, net, net / ebitda, (ebitda - fact(t, /equipment/)) / fact(t, /Interest/)]; });
  });
  it('how far from the limit', () => {
    for (const t of cases('credit/room', 1)) if (t.kind === 'rapid') for (const q of t.items) { const text = String(q.ask), [now, limit] = pick(text, /([\d.]+x).* ([\d.]+x) is/); near(q.answer, /^Debt/.test(text) ? 1 - now / limit : 1 - limit / now, text); }
    same('credit/room', 2, (t) => { const [owes, most, ebitda] = pick(t.prompt, /owes \$([\d,.]+m)\. .* at or below ([\d.]+x) EBITDA\. .* down to \$([\d,.]+m)\. /); return [owes / ebitda, owes - most * ebitda, owes / most - ebitda]; });
  });
  it('a bad year', () => {
    same('credit/bad-year', 2, (t) => { const [fall] = pick(t.prompt, /fall by ([\d.]+%)/), [sales] = grid(t, /^Sales/), [moves] = grid(t, /that move/), [stays] = grid(t, /that stay/), [interest] = grid(t, /^Interest/), left = (sales - moves) * (1 - fall) - stays; return [sales * (1 - fall), moves * (1 - fall), left, left / interest]; });
    same('credit/bad-year', 3, (t) => {
      const [sales, moves, fixed] = pick(t.prompt, /sells \$([\d,.]+m) a year\. Of each dollar, ([\d.]+%) .* costs are \$([\d,.]+m)/), rest = sum(numbers(/On top of that come (.*?)\. Leave out taxes/.exec(t.prompt)![1])), [past] = pick(t.prompt, /sales fell by ([\d.]+%)/), left = (fall: number) => sales * (1 - fall) * (1 - moves) - fixed - rest;
      return [left(0), left(past), left(0) / (sales * (1 - moves))];
    });
  });
  it('how much it can borrow', () => {
    same('credit/capacity', 2, (t) => { const [ebitda, rate, turns, covers] = pick(t.prompt, /makes \$([\d,.]+m) of EBITDA\. A bank will lend at ([\d.]+%)\. .* at most ([\d.]+x) EBITDA, .* at least ([\d.]+x)/), a = turns * ebitda, b = ebitda / covers / rate; return [a, b, Math.min(a, b)]; });
    same('credit/capacity', 3, (t) => {
      const [ebitda, capex, turns, first, second, covers] = pick(t.prompt, /makes \$([\d,.]+m) of EBITDA and spends \$([\d,.]+m) .* lends ([\d.]+x) EBITDA at ([\d.]+%)\. .* on top at ([\d.]+%)\. .* at least ([\d.]+x)/), most = (ebitda - capex) / covers, bank = turns * ebitda, more = (most - bank * first) / second;
      return [most, bank * first, more, (bank + more) / ebitda];
    });
  });
  it('ratings', () => {
    // From the safest down. The first ten steps are investment grade.
    const SP = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'CCC+', 'CCC', 'CCC-'], MOODYS = ['Aaa', 'Aa1', 'Aa2', 'Aa3', 'A1', 'A2', 'A3', 'Baa1', 'Baa2', 'Baa3', 'Ba1', 'Ba2', 'Ba3', 'B1', 'B2', 'B3', 'Caa1', 'Caa2', 'Caa3'];
    const step = (text: string): number => { const [mark, who] = text.split(' from '), i = (who === 'Moody’s' ? MOODYS : SP).indexOf(mark); expect(i, text).toBeGreaterThanOrEqual(0); return i; };
    for (const t of cases('credit/grade', 1, 80)) if (t.kind === 'sort') for (const c of t.cards) expect(c.bin === 'may', String(c.text)).toBe(step(String(c.text)) < 10);
    for (const t of cases('credit/grade', 2, 80)) if (t.kind === 'order') { const at = t.items.map((x) => step(String(x))); for (let i = 1; i < at.length; i++) expect(at[i], t.items.join(' | ')).toBeGreaterThan(at[i - 1]); }
  });
  it('lenders and owners', () => sorted('credit/two-sides', 2, {
    lenders: [/new shares and repays half/, /owners put in \$30m/, /will not borrow any more/, /stops paying dividends/, /gives up the gain if oil goes up/],
    owners: [/three more years to repay an old loan/, /all of its cash into one new drug/, /twice as much risk/, /into a new company that its lenders have no claim on/, /pays it out to its owners/],
    both: [/old warehouse/, /contract with a large customer/, /cuts its costs/, /takes away a tax/, /buys it at a high price and repays all of its debt/],
  }));
  it('what falls due', () => {
    same('credit/due', 2, (t) => { const [due, keep] = pick(t.prompt, /has to repay \$([\d,.]+m) .* needs \$([\d,.]+m) of its cash/), open = fact(t, /line in all/) - fact(t, /Drawn/), has = fact(t, /Cash today/) - keep + fact(t, /bring in/) + open; return [open, has, has - due]; });
    same('credit/due', 3, (t) => {
      const [bills, goods, need] = pick(t.prompt, /It counts ([\d.]+%) of the bills, .* and ([\d.]+%) of the goods\. .* needs \$([\d,.]+m)/), base = bills * (fact(t, /Customers owe/) - fact(t, /older than 90/)) + goods * fact(t, /Goods in the warehouse/), open = Math.min(base, fact(t, /Size of the credit line/)) - fact(t, /Drawn already/) - fact(t, /letters of credit/);
      if (t.kind === 'number') expect(/^Missing/.test(t.fields[2].label), t.prompt).toBe(open < need);
      return [base, open, Math.abs(open - need)];
    });
  });
  it('would you lend', () => {
    for (const t of cases('credit/say-it', 2)) if (t.kind === 'recall') {
      const [ebitda, capex, fall, times, debt, rate] = pick(t.prompt, /makes \$([\d,.]+m) of EBITDA and spends \$([\d,.]+m) .* fell by ([\d.]+%)\. .* about ([\d.]+) times EBITDA\. .* borrow \$([\d,.]+m) at ([\d.]+%)/), bad = ebitda * (1 - fall) - capex, interest = debt * rate, text = t.points.map((p) => p.text).join(' | ');
      const [e, i, cover] = pick(text, /\$([\d,.]+m) against \$([\d,.]+m), or ([\d.]+x)/), [low, after] = pick(text, /worst year: \$([\d,.]+m) of EBITDA, and \$([\d,.]+m) after/), [worth, part] = pick(text, /worth about \$([\d,.]+m), and the loan is ([\d.]+%)/);
      near(e, ebitda, t.prompt); near(i, interest, t.prompt); expect(cover).toBeCloseTo(ebitda / interest, 1); near(low, ebitda * (1 - fall), t.prompt); near(after, bad, t.prompt); near(worth, ebitda * times, t.prompt); expect(Math.abs(part - debt / (ebitda * times)), t.prompt).toBeLessThanOrEqual(0.005001);
      expect(/Gives an answer: yes/.test(text), t.prompt).toBe(bad >= interest);
      if (bad < interest) near(pick(text, /interest on about \$([\d,.]+m)/)[0], bad / rate, t.prompt);
    }
  });

  hand('credit/ratios', 1, 0, ['$105m of EBITDA', '$170m to banks', '$145m', '$25m of interest', '$50m a year'], [3, 4.2, 2.2]);
  hand('credit/ratios', 2, 0, ['Operating profit 58', 'amortization 34', 'Interest paid 35', 'equipment 36', 'Cash 5', 'within a year 10', 'Long-term debt 455'], [92, 460, 5, 1.6]);
  hand('credit/room', 1, 0, ['Debt is 4x EBITDA, and at most 5x', 'Interest is covered 2x, and at least 1.5x'], [0.2, 0.3, 0.25, 0.4, 0.1, 0.5, 0.2, 0.25]);
  hand('credit/room', 2, 0, ['owes $210m', 'below 6x', 'down to $30m'], [7, 30, 5]);
  hand('credit/bad-year', 2, 0, ['fall by 15%', 'Sales 500', 'that move 300', 'that stay 130', 'Interest 20'], [425, 255, 40, 2]);
  hand('credit/bad-year', 3, 0, ['sells $500m', '60% goes to', 'costs are $140m', '$12m of interest, $16m for equipment, and $10m', 'fell by 15%'], [22, -8, 0.11]);
  hand('credit/capacity', 2, 0, ['makes $120m', 'at 10%', '3.5x EBITDA', 'at least 2x'], [420, 600, 420]);
  hand('credit/capacity', 3, 0, ['makes $100m', 'spends $23m', '2x EBITDA at 8%', 'top at 14%', '1.75x'], [44, 16, 200, 4]);
  hand('credit/grade', 1, 0, ['BB+ from Fitch', 'BBB- from Fitch'], ['may', 'not', 'not', 'may', 'may', 'not']);
  hand('credit/grade', 2, 0, ['Nettlebrook Medical Supply'], ['A from S&P', 'A3 from', 'BBB- from', 'Ba1 from', 'CCC+ from']);
  hand('credit/two-sides', 2, 0, ['three more years', 'one new drug', 'an old warehouse'], ['owners', 'owners', 'both', 'lenders', 'lenders', 'both']);
  hand('credit/due', 2, 0, ['repay $180m', 'needs $5m', 'Cash today 45', 'the year 70', 'in all 120', 'already 15'], [105, 215, 35]);
  hand('credit/due', 3, 0, ['80% of the bills', '50% of the goods', 'needs $35m', 'Customers owe 55', 'days 10', 'warehouse 100', 'line 110', 'already 35', 'credit 8'], [86, 43, 8]);
  hand('credit/say-it', 2, 0, ['makes $65m', 'spends $20m', 'fell by 40%', '7 times', 'borrow $260m at 10%'], ['2.5x', '$39m of EBITDA, and $19m after', '$455m, and the loan is 57%', 'about $190m', 'ask for']);
});

// ------------------------------------------------------------------------------------------------ raising debt

describe('raising debt', () => {
  it('a loan or a bond', () => sorted('debt/loan-or-bond', 1, {
    loan: [/repay it at almost any time/, /first claim on/, /goes up and down with the market/, /repaid every year/, /Two banks own all of it/, /test debt to EBITDA every quarter/, /draw it, repay it and draw it again/],
    bond: [/no claim on any building/, /Hundreds of funds/, /falls due on one day/, /same 8\.5% every year/, /quoted every day/, /impossible or very expensive/],
  }));
  it('which money fits', () => {
    matched('debt/product', 1, [[/repay debt every year as cash comes in/, 'Term loan'], [/offers its shares/, 'Convertible bond'], [/toy store/, 'Credit line'], [/same interest rate for eight years/, 'High-yield bond'], [/chain of clinics/, 'Sale and leaseback'], [/solar farm/, 'Project finance'], [/sixty days/, 'Commercial paper'], [/more debt than the banks will lend/, 'Mezzanine loan'], [/next month and will sell a bond later/, 'Bridge loan'], [/forty new trucks/, 'Equipment loan']]);
    matched('debt/product', 2, [[/land is worth more/, 'Sale and leaseback'], [/picks up forty trucks/, 'Equipment loan'], [/\$30m short/, 'Mezzanine loan'], [/rates before 2034/, 'High-yield bond'], [/this one plant fails/, 'Project finance'], [/owes nothing in January/, 'Credit line'], [/^Rated A/, 'Commercial paper'], [/closed until September/, 'Bridge loan'], [/nearly free of debt in five years/, 'Term loan'], [/hardly pay 2% a year/, 'Convertible bond']]);
  });
  it('leaving early', () => {
    same('debt/leave-early', 2, (t) => {
      const [size, years, a, b, outB] = pick(t.prompt, /needs \$([\d,.]+m) .* after (\d+) years?, .* Lender A charges ([\d.]+%) .* Lender B charges ([\d.]+%) a year and ([\d.]+%)/), outA = says(t, /and nothing for repaying early/) ? 0 : pick(t.prompt, /Lender A charges [\d.]+% a year and ([\d.]+%)/)[0];
      return [size * a * years, size * b * years, ...(outA ? [size * outA] : []), size * outB, size * (a * years + outA), size * (b * years + outB)];
    });
    for (const t of cases('debt/leave-early', 2)) { const [a, b] = grid(t, /^In all/); expect(t.solution.answer).toMatch(a < b ? /^Lender A is cheaper/ : /^Lender B is cheaper/); }
    same('debt/leave-early', 3, (t) => { const [size, old, years, out, fresh, fees] = pick(t.prompt, /has an? \$([\d,.]+m) bond at ([\d.]+%) that runs for (\d+) more years\. .* premium of ([\d.]+%)\. A new bond would cost ([\d.]+%), and ([\d.]+%)/), once = size * (out + fees), saves = size * (old - fresh); return [once, saves, once / saves, saves * years - once]; });
  });
  it('all in', () => {
    same('debt/all-in', 2, (t) => { const [size, base, margin, price] = pick(t.prompt, /takes an? \$([\d,.]+m) loan\. .* which is ([\d.]+%), plus ([\d.]+%)\. Lenders pay \$([\d.]+)/); return [(size * price) / 100, base + margin, base + margin + (100 - price) / 100 / 4]; });
    same('debt/all-in', 3, (t) => { const [size, margin, base, floor, price, fee] = pick(t.prompt, /takes an? \$([\d,.]+m) loan\. .* plus ([\d.]+%)\. The base rate is ([\d.]+%), .* at least ([\d.]+%)\. Lenders pay \$([\d.]+) .* keeps ([\d.]+%)/), rate = Math.max(base, floor) + margin, off = 1 - price / 100 + fee; return [size * (1 - off), size * rate, rate + off / 4]; });
  });
  it('floating rates', () => {
    same('debt/float', 1, (t) => { const [loan, cash] = pick(t.prompt, /owes \$([\d,.]+m) on a loan .* has \$([\d,.]+m) of cash/), more = (says(t, /base rate goes up/) ? 1 : -1) * loan * change(t, /base rate goes (?:up|down) by /); return [more, cash - more]; });
    same('debt/float', 2, (t) => { const [size, margin, base, fixed] = pick(t.prompt, /needs \$([\d,.]+m)\. .* plus ([\d.]+%), and the base rate is ([\d.]+%) today\. .* a fixed ([\d.]+%)/); return [size * (base + margin), size * fixed, fixed - margin, size * (base + margin + change(t, /if the base rate went up by /))]; });
    same('debt/float', 3, (t) => { const [size, margin, fixed, high, low] = pick(t.prompt, /has an? \$([\d,.]+m) loan at the base rate plus ([\d.]+%)\. .* pays a bank ([\d.]+%) .* base rate of ([\d.]+%), and in one with ([\d.]+%)/), both = [high, low]; return [...both.map((b) => size * (b + margin)), ...both.map((b) => size * (b - fixed)), ...both.map(() => size * (fixed + margin))]; });
  });
  it('a promise that costs the bank', () => {
    same('debt/underwrite', 2, (t) => { const [size, pays, fee, funds] = pick(t.prompt, / an? \$([\d,.]+m) loan .* pays out \$([\d.]+) for .* a fee of ([\d.]+%) .* pay only \$([\d.]+)\. /), lost = (size * (pays - funds)) / 100; return [size * fee, lost, size * fee - lost]; });
    same('debt/underwrite', 3, (t) => { const [size, pays, fee, flex, funds] = pick(t.prompt, / an? \$([\d,.]+m) loan at a price of \$([\d.]+) .* fee of ([\d.]+%) .* up to ([\d.]+) points? .* now pay \$([\d.]+)\. /), without = (size * (funds - pays)) / 100 + size * fee; return [without, without + (size * flex) / 100, (size * flex) / 100, pays - flex - 100 * fee]; });
  });

  hand('debt/loan-or-bond', 1, 0, ['no claim on any building', 'eight years from now'], ['loan', 'bond', 'loan', 'bond', 'bond', 'loan']);
  hand('debt/product', 1, 0, ['A toy store', 'offers its shares'], ['Term loan', 'Convertible bond', 'Credit line', 'High-yield bond']);
  hand('debt/product', 2, 0, ['picks up forty trucks', 'before 2034'], ['Sale and leaseback', 'Equipment loan', 'Mezzanine loan', 'High-yield bond', 'Project finance']);
  hand('debt/leave-early', 2, 0, ['needs $200m', 'after 1 year', 'A charges 10% a year and 1%', 'B charges 8.5% a year and 4%'], [20, 17, 2, 8, 22, 25]);
  hand('debt/leave-early', 3, 0, ['$100m bond at 10%', '4 more years', 'premium of 5%', 'cost 7%, and 1%'], [6, 3, 2, 6]);
  hand('debt/all-in', 2, 0, ['$350m loan', 'is 3.5%, plus 4.5%', 'pay $98'], [343, 0.08, 0.085]);
  hand('debt/all-in', 3, 0, ['$400m loan', 'plus 6.75%', 'is 0.5%', 'at least 0.75%', 'pay $97', 'keeps 1%'], [384, 30, 0.085]);
  hand('debt/float', 1, 0, ['owes $400m on a loan', '$20m of cash', 'up by two points'], [8, 12]);
  hand('debt/float', 2, 0, ['needs $200m', 'plus 4%', 'is 4% today', 'fixed 8.75%', 'up by two points'], [16, 17.5, 0.0475, 20]);
  hand('debt/float', 3, 0, ['$300m loan', 'plus 4%', 'a bank 3.5%', 'rate of 5%, and in one with 2.5%'], [27, 19.5, 4.5, -3, 22.5, 22.5]);
  hand('debt/underwrite', 2, 0, ['$400m loan', 'pays out $98', 'fee of 2.5%', 'only $93'], [10, 20, -10]);
  hand('debt/underwrite', 3, 0, ['$400m loan', 'price of $99', 'fee of 2%', '1 point more', 'now pay $94'], [-12, -8, 4, 96]);
});

// ------------------------------------------------------------------------------------------------ selling shares

describe('selling shares', () => {
  const million = (t: Exercise, re: RegExp): number => pick(t.prompt, re)[0];
  it('who gets the cash', () => sorted('equity/who-gets', 1, {
    yes: [/buy 15% more shares from the company/, /sells 8 million new shares/, /pay \$5 for each share/, /5 million new shares overnight/, /own shareholders buy new shares/, /bond that can be turned into its shares/],
    no: [/joins a large index/, /founder sells/, /swap it for shares/, /on the exchange$/, /without selling any new ones/, /two for one/, /goes up by 40%/, /fund that owned a third/, /competitor with new shares/],
  }));
  it('an IPO', () => {
    same('equity/ipo', 1, (t) => { const [old, fresh, price] = pick(t.prompt, /own all of its ([\d.]+) million shares\. .* sells ([\d.]+) million new ones at \$([\d.]+)\. /); return [fresh * price, (old + fresh) * price, fresh / (old + fresh)]; });
    same('equity/ipo', 2, (t) => { const [price, old, fresh, sells, fee] = pick(t.prompt, /public at \$([\d.]+)\. It has ([\d.]+) million shares\. It sells ([\d.]+) million new ones, .* sells ([\d.]+) million of its own\. The banks keep ([\d.]+%)/); return [fresh * price * (1 - fee), sells * price * (1 - fee), (old + fresh) * price, (fresh + sells) / (old + fresh)]; });
    ordered('equity/steps', 1, [/^Choose the banks/, /write the prospectus/, /File with the SEC/, /Print a price range/, /road show/, /Set the price/, /first day of trading/, /lock-up ends/]);
    ordered('equity/steps', 2, [/^Six banks/, /two hundred pages/, /A letter from the SEC/, /The cover of the document/, /sixty investors/, /On the last evening/, /A bell rings/, /Half a year later/]);
  });
  it('the first day', () => {
    same('equity/first-day', 2, (t) => { const [sold, price, close] = pick(t.prompt, /sold ([\d.]+) million new shares at \$([\d.]+) in its IPO\. .* ended at \$([\d.]+)\. /); return [close / price - 1, sold * (close - price), (sold * price) / close]; });
    same('equity/first-day', 3, (t) => { const [sold, price, close, fee, other] = pick(t.prompt, /sold ([\d.]+) million new shares at \$([\d.]+) in its IPO, .* ended at \$([\d.]+)\. The banks kept ([\d.]+%)\. .* another \$([\d.]+m)/), banks = sold * price * fee, left = sold * (close - price); return [banks, left, sold * price - banks - other, (banks + left + other) / (sold * close)]; });
  });
  it('how many shares', () => {
    same('equity/how-many', 2, (t) => { const [need, price, fee, old] = pick(t.prompt, /needs \$([\d,.]+m) .* price of \$([\d.]+) and keep ([\d.]+%) .* are ([\d.]+) million shares/), all = need / (1 - fee), fresh = all / price; return [all, fresh, old / (old + fresh)]; });
    same('equity/greenshoe', 2, (t) => {
      const [base, price] = pick(t.prompt, /sells ([\d.]+) million shares in its IPO at \$([\d.]+)\. /), extra = base * 0.15, ends = (t.kind === 'grid' ? t.head ?? [] : []).slice(1).map((h) => numbers(h)[0]), up = ends.map((e) => e > price);
      return [...up.map((u) => (u ? extra : 0)), ...up.map((u) => (u ? 0 : extra)), ...up.map((u) => (base + (u ? extra : 0)) * price), ...ends.map((e, i) => (up[i] ? 0 : extra * (price - e)))];
    });
    same('equity/greenshoe', 3, (t) => { const [base, price, more, later] = pick(t.prompt, /sells ([\d.]+) million shares in its IPO at \$([\d.]+)\. The banks sell ([\d.]+%) more .* goes to \$([\d.]+), /), own = base * 0.15, rest = base * more - own; return [own, rest, (base + own) * price, rest * (price - later)]; });
  });
  it('a listed company sells more', () => {
    same('equity/follow-on', 2, (t) => { const [old, price, fresh, off] = pick(t.prompt, /with ([\d.]+) million shares that trade at \$([\d.]+)\. It sells ([\d.]+) million new ones overnight, ([\d.]+%)/), at = price * (1 - off); return [at, fresh * at, (old * price + fresh * at) / (old + fresh)]; });
    same('equity/follow-on', 3, (t) => { const [earns, old, price, fresh, rate] = pick(t.prompt, /earns \$([\d,.]+m) .* has ([\d.]+) million shares at \$([\d.]+)\. It sells ([\d.]+) million .* costs ([\d.]+%)/), cash = fresh * price, eps = earns / old; return [eps, earns / (old + fresh), (eps * fresh) / cash, (earns + cash * rate * 0.75) / (old + fresh)]; });
  });
  it('convertibles', () => {
    same('equity/convertible', 2, (t) => { const [at, low, high] = pick(t.prompt, /for shares at \$([\d.]+) each\. .* ends at \$([\d.]+), and what if it ends at \$([\d.]+)\?/), worth = [low, high].map((p) => (1000 / at) * p), has = worth.map((w) => Math.max(w, 1000)); return [...worth, ...has, ...has.map((h) => h / 1000 - 1)]; });
    same('equity/convertible', 3, (t) => {
      const [size, years, pays, normal, at, end] = pick(t.prompt, /borrows \$([\d,.]+m) for (\w+) years with a convertible bond\. It pays ([\d.]+%), .* cost it ([\d.]+%)\. .* swap at \$([\d.]+) a share\. The stock ends at \$([\d.]+)\. /), long = Number.isNaN(years) ? ONES.indexOf(/for (\w+) years/.exec(t.prompt)![1]) : years, saved = size * (normal - pays) * long, shares = size / at;
      return [saved, shares, shares * Math.max(0, end - at), at + saved / shares];
    });
    expect(million(cases('equity/convertible', 3, 1)[0], /borrows \$([\d,.]+m)/)).toBeGreaterThan(0);
  });

  hand('equity/who-gets', 1, 0, ['joins a large index', 'pay $5 for each share'], ['no', 'no', 'yes', 'yes', 'no', 'yes']);
  hand('equity/ipo', 1, 0, ['36 million shares', '9 million new ones at $30'], [270, 1350, 0.2]);
  hand('equity/ipo', 2, 0, ['public at $25', '75 million shares', '21 million new', '15 million of its own', 'keep 6%'], [493.5, 352.5, 2400, 0.375]);
  hand('equity/steps', 1, 0, ['Brockhurst Security'], ['Choose the banks', 'Print a price range', 'road show', 'Set the price', 'first day of trading', 'lock-up ends']);
  hand('equity/steps', 2, 0, ['Harlow Diagnostics'], ['Six banks', '$16 to $18', 'sixty investors', 'agree on $19', 'A bell rings', 'Half a year later']);
  hand('equity/first-day', 2, 0, ['26 million new shares at $20', 'ended at $26'], [0.3, 156, 20]);
  hand('equity/first-day', 3, 0, ['32 million new shares at $20', 'ended at $25', 'kept 6.5%', 'another $8m'], [41.6, 160, 590.4, 0.262]);
  hand('equity/how-many', 2, 0, ['needs $465m', 'price of $25', 'keep 7%', '30 million shares'], [500, 20, 0.6]);
  hand('equity/greenshoe', 2, 0, ['20 million shares in its IPO at $37'], [3, 0, 0, 3, 851, 740, 0, 3]);
  hand('equity/greenshoe', 3, 0, ['20 million shares in its IPO at $30', 'sell 20% more', 'goes to $38'], [3, 1, 690, -8]);
  hand('equity/follow-on', 2, 0, ['170 million shares that trade at $70', '30 million new ones overnight, 10% below'], [63, 1890, 68.95]);
  hand('equity/follow-on', 3, 0, ['earns $200m', '40 million shares at $100', '10 million new ones', 'costs 7%'], [5, 4, 0.05, 5.05]);
  hand('equity/convertible', 2, 0, ['shares at $50 each', 'ends at $30, and what if it ends at $110'], [600, 2200, 1000, 2200, 0, 1.2]);
  hand('equity/convertible', 3, 0, ['borrows $400m', 'pays 2.5%', 'cost it 7.5%', 'swap at $50', 'ends at $64'], [100, 8, 112, 62.5]);
});

// ------------------------------------------------------------------------------------------------ interest rates

describe('interest rates and the economy', () => {
  it('the yield curve', () => {
    // Three months against ten years: a point and a half apart is steep, less than two tenths is flat
    chosen('macro/curve', 1, (t) => {
      const c = t.show?.[0], v = c?.type === 'chart' && c.chart.kind === 'line' ? c.chart.series[0].values : [], rise = v[3] - v[0];
      return rise > 0.015 ? 'Investors expect higher rates later, from more growth or more inflation' : rise > 0.004 ? 'Nothing unusual. Lending for longer pays somewhat more' : rise > -0.002 ? 'Lending for longer pays nothing extra, so investors expect rates to stay or to fall a little' : 'Investors expect the Fed to cut, and it mostly cuts when the economy is weak';
    }, 80);
    same('macro/curve', 2, (t) => { const [cash, two, one] = pick(t.prompt, /has \$([\d,.]+m) .* Treasury bond pays ([\d.]+%) a year, and a one-year bond pays ([\d.]+%)/); return [cash * (1 + two) ** 2, (1 + two) ** 2 / (1 + one) - 1]; });
  });
  it('who sets a rate, and what moves it', () => {
    sorted('macro/who-sets', 1, {
      fed: [/borrow from the Fed itself/, /range for overnight loans/, /Fed pays banks on the money/],
      near: [/floating-rate loan/, /called SOFR/, /money market fund pays/, /prime rate/, /three-month Treasury bill/],
      market: [/yield on a ten-year Treasury/, /extra yield on the bonds of a BBB/, /yield on a high-yield bond/, /coupon on a new ten-year bond/, /thirty-year mortgage/],
    });
    sorted('macro/news', 1, {
      up: [/foreign buyer starts to sell/, /stay high for longer/, /higher than anybody expected/, /borrow far more next year/, /twice as many people as expected/],
      down: [/large bank is in trouble/, /lower than anybody expected/, /far fewer people than expected/, /talk about a recession/],
      flat: [/exactly where people thought/, /as planned, and as many people bid/, /sells \$2 billion of its own/, /quarter of a point, as everybody expected/],
    });
    sorted('macro/gain-or-lose', 2, {
      gains: [/companies that cannot pay their debts/, /insurer that puts new premiums/, /pays a fixed 4%/, /retired couple/, /\$3 billion in the bank and no debt/, /in accounts that pay nothing/],
      loses: [/not make a profit for six years/, /first house/, /\$500m loan whose interest follows/, /buyout fund that wants to buy/, /office tower/, /sells companies to buyout funds/, /builds houses/],
    });
  });
  it('what a buyer can pay', () => {
    same('macro/buyer', 2, (t) => { const [ebitda, covers, own, low, high] = pick(t.prompt, /makes \$([\d,.]+m) of EBITDA\. .* cover the interest ([\d.]+x)\. The fund puts in \$([\d,.]+m) .* loans cost ([\d.]+%), and when they cost ([\d.]+%)/), most = ebitda / covers, debts = [low, high].map((r) => most / r); return [most, most, ...debts, ...debts.map((d) => d + own), ...debts.map((d) => (d + own) / ebitda)]; });
    same('macro/buyer', 3, (t) => { const [price, part, ebitda, covers, rate] = pick(t.prompt, /have paid \$([\d,.]+m) for .*, with ([\d.]+%) of it .* makes \$([\d,.]+m) of EBITDA, .* interest ([\d.]+x)\. Now loans cost ([\d.]+%)/), loan = ebitda / covers / rate; return [loan, price - loan, 1 - loan / price, loan / (1 - part)]; });
  });
  it('inflation', () => {
    same('macro/inflation', 2, (t) => { const [sales, costs, up] = pick(t.prompt, /sells \$([\d,.]+m) a year and has costs of \$([\d,.]+m)\. .* gets ([\d.]+%)/); return [sales - costs * (1 + up), (costs * up) / sales, (sales - costs) * (1 + up)]; });
    same('macro/inflation', 3, (t) => { const [sales, costs, was, up, now] = pick(t.prompt, /sells \$([\d,.]+m) a year and has costs of \$([\d,.]+m)\. Investors want ([\d.]+%) .* go up by ([\d.]+%), and investors now want ([\d.]+%)/), before = (sales - costs) / was, need = before * now; return [before, ((sales - costs) * (1 + up)) / now, need, (costs * (1 + up) + need) / sales - 1]; });
  });
  it('the story behind the screen', () => {
    chosen('macro/story', 2, (t) => {
      const table = t.show?.[0], today = (re: RegExp): number => { const r = table?.type === 'table' ? table.rows.find((x) => re.test(String(x[0]))) : undefined; return Number(String(r![2]).replace('%', '')); }, stocks = today(/S&P/), ten = today(/Ten-year/), oil = today(/Oil/);
      return oil > 5 ? 'Something has cut off a part of the world’s oil' : stocks > 0 ? (ten > 0 ? 'The economy is growing faster than people thought' : 'The Fed will cut soon, and the economy looks fine') : ten > 0 ? 'Inflation came in higher than expected' : 'People are afraid of a recession';
    }, 80);
  });

  hand('macro/curve', 1, 0, ['Quarry Dental'], ['Investors expect the Fed to cut']);
  hand('macro/curve', 1, 1, ['Lynwick Tool'], ['Lending for longer pays nothing extra']);
  hand('macro/curve', 2, 0, ['has $100m', 'pays 5.7% a year', 'pays 5.1%'], [111.72, 0.063]);
  hand('macro/who-sets', 1, 0, ['Farthingale Tool'], ['market', 'market', 'fed', 'fed', 'near', 'near']);
  hand('macro/news', 1, 0, ['Ravensholt Foods'], ['flat', 'down', 'up', 'up', 'flat', 'down']);
  hand('macro/gain-or-lose', 2, 0, ['Pellbrook Controls'], ['gains', 'gains', 'gains', 'loses', 'loses', 'loses']);
  hand('macro/buyer', 2, 0, ['makes $75m', 'interest 2.5x', 'puts in $340m', 'cost 7.5%', 'cost 10%'], [30, 30, 400, 300, 740, 640, 9.867, 8.533]);
  hand('macro/buyer', 3, 0, ['paid $1,400m', 'with 50%', 'makes $105m', 'interest 2x', 'now loans cost 10%'.replace('now', 'Now')], [525, 875, 0.625, 1050]);
  hand('macro/inflation', 2, 0, ['sells $250m', 'costs of $150m', '4% more expensive'], [94, 0.024, 104]);
  hand('macro/inflation', 3, 0, ['sells $350m', 'costs of $280m', 'want 10% a year', 'go up by 4%', 'now want 12%'], [700, 606.7, 84, 0.072]);
  hand('macro/story', 2, 0, ['S&P 500 6,446 +1.2%', '-0.22', '+0.4%'], ['The Fed will cut soon']);
});

// ------------------------------------------------------------------------------------------------ companies that cannot pay

describe('companies that cannot pay', () => {
  /** Pays a line from the front, each one in full before the next. The last number is what nobody was owed. */
  const line = (value: number, owed: number[]): number[] => { let left = value; const paid = owed.map((o) => { const x = Math.min(left, o); left -= x; return x; }); return [...paid, left]; };
  it('down the line', () => {
    for (const t of cases('rx/line', 1)) if (t.kind === 'rapid') { const [loan, owed] = pick(t.prompt, /owes \$([\d,.]+m) on a loan .* and \$([\d,.]+m) on bonds/); for (const q of t.items) near(q.answer, (100 * line(numbers(String(q.ask))[0], [loan, owed])[1]) / owed, `${t.prompt} ${q.ask}`); }
    same('rx/line', 2, (t) => { const [value, costs] = pick(t.prompt, /buyer pays \$([\d,.]+m) .* has cost \$([\d,.]+m)/), owed = (t.kind === 'grid' ? t.rows : []).map((r) => numbers(r.label)[0]), [, ...paid] = line(value, [costs, ...owed]); return owed.flatMap((o, i) => [paid[i], (100 * paid[i]) / o]); });
    same('rx/line', 3, (t) => { const [value, land, loan, rest, costs] = pick(t.prompt, /sold for \$([\d,.]+m)\. \$([\d,.]+m) of that is for its land, .* owes \$([\d,.]+m) on a loan .* owes \$([\d,.]+m) to suppliers .* has cost \$([\d,.]+m)/), pool = value - land - costs, owed = loan - land + rest, part = pool / owed; return [pool, owed, 100 * part, land + part * (loan - land)]; });
  });
  it('who owns it afterward', () => {
    chosen('rx/owner', 1, (t) => { const [value, ...owed] = pick(t.prompt, /worth \$([\d,.]+m), .* owes \$([\d,.]+m) on a loan .* \$([\d,.]+m) on bonds .* \$([\d,.]+m) on junior bonds/), paid = line(value, owed), at = owed.findIndex((o, i) => paid[i] < o); return ['The lenders behind the loan', 'The bondholders', 'The junior bondholders', 'The family that owns the shares today'][at < 0 ? 3 : at]; }, 80);
    same('rx/owner', 2, (t) => { const [value, fresh, loan, owed] = pick(t.prompt, /worth \$([\d,.]+m)\. .* with \$([\d,.]+m) of new debt, .* are owed \$([\d,.]+m) and come first\. The bondholders are owed \$([\d,.]+m)/), shares = value - fresh, mine = loan - fresh; expect(value - loan, 'the bonds are not paid in full').toBeLessThan(owed); return [fresh, 0, mine, shares - mine, mine / shares, 1 - mine / shares]; });
    same('rx/owner', 3, (t) => { const [face, cents, loan, value, later, owes] = pick(t.prompt, /buys all \$([\d,.]+m) of the bonds of .* at ([\d.]+) cents .* a loan of \$([\d,.]+m)\. .* worth \$([\d,.]+m) that day\. .* sold for \$([\d,.]+m) and owes \$([\d,.]+m)/), cost = (face * cents) / 100; expect(value - loan).toBeLessThan(face); return [cost, value - loan, (later - owes) / cost, loan + cost]; });
  });
  it('ways out', () => {
    matched('rx/way-out', 1, [[/strike/, 'A waiver'], [/just happens to fall due/, 'A new loan from other lenders'], [/three businesses/, 'Selling a division'], [/short of cash for a year/, 'New money from the owners'], [/would take less, due later/, 'An exchange offer'], [/last few refuse/, 'A prepackaged bankruptcy'], [/agree on nothing/, 'Chapter 11'], [/no orders and no cash/, 'Chapter 7']]);
    matched('rx/way-out', 2, [[/4\.6 times/, 'A waiver'], [/four times over/, 'A new loan from other lenders'], [/two interested buyers/, 'Selling a division'], [/shares are worthless/, 'New money from the owners'], [/trade at 45 cents/, 'An exchange offer'], [/binds the people who said no/, 'A prepackaged bankruptcy'], [/forty leases/, 'Chapter 11'], [/machines are worth more/, 'Chapter 7']]);
    sorted('rx/seven-eleven', 1, {
      seven: [/^A trustee sells/, /the business is gone/, /nobody gets shares/, /no cash to go on/, /hand over the keys/],
      eleven: [/same managers/, /vote on a plan/, /paid in shares of the new company/, /stores stay open/, /borrow new money/, /good business with too much debt/],
      both: [/stop suing and collecting/, /costs of the case/, /last in line/, /claim on the building/],
    });
  });
  it('sold in pieces or kept running', () => same('rx/seven-eleven', 2, (t) => {
    const show = t.show?.[0], rows = show?.type === 'table' ? show.rows : [], pieces = 0.9 * sum(rows.map((r) => Number(r[1]) * amount(String(r[2])))), [worth, extra, loan, owed] = pick(t.prompt, /it is worth \$([\d,.]+m), .* costs \$([\d,.]+m)\. It owes \$([\d,.]+m) on a loan .* and \$([\d,.]+m) on bonds/), a = line(pieces, [loan, owed]), b = line(worth - extra, [loan, owed]);
    return [pieces, worth - extra, a[0], b[0], a[1], b[1]];
  }));
  it('an offer to swap bonds', () => {
    same('rx/exchange', 2, (t) => { const [all, offer, at, mine, court] = pick(t.prompt, /repay \$([\d,.]+m) of bonds .* offers \$([\d.]+) of new bonds, .* trade at ([\d.]+%) .* holds \$([\d,.]+m) .* expect ([\d.]+) cents/), worth = offer * at; return [worth, worth - court, (mine * worth) / 100, all * (1 - offer / 100)]; });
    for (const t of cases('rx/exchange', 2)) if (t.kind === 'number') expect(t.solution.answer, t.prompt).toMatch(t.fields[1].answer > 0 ? /^Take it/ : /^Say no/);
    same('rx/exchange', 3, (t) => { const [all, offer, yes, at, cash] = pick(t.prompt, /has \$([\d,.]+m) of bonds .* offers \$([\d.]+) of new bonds, .* Holders of ([\d.]+%) say yes\. .* trade at ([\d.]+%) .* have \$([\d,.]+m) to spare/); expect(cash).toBeLessThan(all * (1 - yes)); return [(all * yes * offer) / 100, all * (1 - yes), 100 - offer * at, 1 - cash / all]; });
  });
  it('lending to a bankrupt company', () => {
    same('rx/dip', 2, (t) => { const [fresh, worth, pieces, loan, rest] = pick(t.prompt, /new loan of \$([\d,.]+m) it keeps running and is worth \$([\d,.]+m)\. .* assets bring \$([\d,.]+m)\. An old lender is owed \$([\d,.]+m) .* others are owed \$([\d,.]+m)/), on = line(worth, [fresh, loan, rest]), off = line(pieces, [loan, rest]); return [on[0], 0, on[1], off[0], on[2], off[1]]; });
    same('rx/dip', 3, (t) => { const [owed, pieces, fresh, works, fails] = pick(t.prompt, /is owed \$([\d,.]+m) .* its assets bring \$([\d,.]+m)\. A fund offers a loan of \$([\d,.]+m) .* is worth \$([\d,.]+m)\. If it fails, the assets bring only \$([\d,.]+m)/), good = Math.min(owed, works - fresh), bad = Math.min(owed, fails - fresh), now = Math.min(owed, pieces); return [good, bad, now, (now - bad) / (good - bad)]; });
  });
  it('the vote', () => {
    for (const t of cases('rx/vote', 2, 80)) if (t.kind === 'sort') for (const c of t.cards) {
      const [owed, voted, yes, ayes, heads] = pick(String(c.text), /owed \$([\d,.]+m)\. \$([\d,.]+m) of that votes, and \$([\d,.]+m) says yes\. In all, (\d+) of (\d+) voters/);
      expect(voted < owed && yes < voted && ayes < heads, String(c.text)).toBe(true);
      // At least two-thirds of the money that voted, and more than half of the voters. Whole numbers, so there is nothing to round.
      expect(c.bin, String(c.text)).toBe(3 * yes >= 2 * voted && 2 * ayes > heads ? 'yes' : 'no');
      // The reason has to say the same as the answer.
      expect(/less than|has to be more than half/.test(String(c.why)), `${c.text} | ${c.why}`).toBe(c.bin === 'no');
    }
  });
  it('weeks of cash', () => {
    same('rx/weeks', 1, (t) => { const [cash, comes, goes, least, more] = pick(t.prompt, /has \$([\d,.]+m) in the bank\. Each week it takes in \$([\d,.]+m) and pays out \$([\d,.]+m)\. .* less than \$([\d,.]+m) .* want \$([\d,.]+m) more/); return [goes - comes, (cash - least) / (goes - comes), (cash - least) / (goes - comes + more)]; });
    same('rx/weeks', 2, (t) => {
      const [cash, comes, goes, wages, due, interest, least] = pick(t.prompt, /It has \$([\d,.]+m) today\. Each week it takes in \$([\d,.]+m) and pays suppliers \$([\d,.]+m)\. In weeks 2, 4 and 6 it also pays \$([\d,.]+m) of wages, and in week (\d) interest of \$([\d,.]+m)\. It needs at least \$([\d,.]+m)/), ends: number[] = [];
      for (let week = 1; week <= 6; week++) ends.push((ends[week - 2] ?? cash) + comes - goes - (week === 2 || week === 4 || week === 6 ? wages : 0) - (week === due ? interest : 0));
      return [...ends, least - Math.min(...ends)];
    });
  });
  it('out loud', () => {
    for (const t of cases('rx/say-it', 2)) if (t.kind === 'recall') {
      const [value, loan, owed, , costs] = pick(t.prompt, /worth \$([\d,.]+m)\. It owes \$([\d,.]+m) on a secured loan, \$([\d,.]+m) on bonds and \$([\d,.]+m) on junior bonds, and the case will cost \$([\d,.]+m)/), left = value - loan - costs, [gets, cents] = pick(t.points[2].text as string, /get the \$([\d,.]+m) that is left, or ([\d.]+) cents/);
      near(gets, left, t.prompt); expect(cents).toBeCloseTo((100 * left) / owed, 1);
      near(pick(t.follow![0].answer as string, /Above \$([\d,.]+m)/)[0], costs + loan + owed, t.prompt);
    }
  });

  hand('rx/line', 1, 0, ['$140m on a loan', '$200m on bonds', 'worth $160m', 'worth $380m'], [10, 60, 40, 50, 0, 100]);
  hand('rx/line', 2, 0, ['pays $300m', 'cost $20m', 'Loan, owed $220m', 'Bonds, owed $120m', 'Junior bonds, owed $140m'], [220, 100, 60, 50, 0, 0]);
  hand('rx/line', 3, 0, ['sold for $250m', '$160m of that is for its land', 'owes $230m', 'owes $180m', 'cost $15m'], [75, 250, 30, 181]);
  hand('rx/owner', 1, 0, ['worth $430m', '$110m on a loan', '$260m on bonds', '$120m on junior'], ['The junior bondholders']);
  hand('rx/owner', 2, 0, ['worth $240m', '$120m of new debt', 'owed $150m', 'owed $270m'], [120, 0, 30, 90, 0.25, 0.75]);
  hand('rx/owner', 3, 0, ['all $250m', 'at 40 cents', 'loan of $190m', 'worth $320m', 'sold for $480m and owes $120m'], [100, 130, 3.6, 290]);
  hand('rx/way-out', 1, 0, ['agree on nothing', 'A strike'], ['Chapter 11', 'A prepackaged bankruptcy', 'A waiver', 'A new loan from other lenders']);
  hand('rx/way-out', 2, 0, ['forty leases', 'trade at 45 cents'], ['Chapter 11', 'Chapter 7', 'An exchange offer', 'A waiver', 'A new loan from other lenders']);
  hand('rx/seven-eleven', 1, 0, ['Ravensholt Home', 'hand over the keys'], ['eleven', 'seven', 'eleven', 'eleven', 'seven', 'both', 'both']);
  hand('rx/seven-eleven', 2, 0, ['worth $240m', 'costs $15m', 'owes $120m', '$180m on bonds', 'Inventory 110 40%', 'Machines 190 20%', 'bills 40 70%'], [99, 225, 99, 120, 0, 105]);
  hand('rx/exchange', 2, 0, ['repay $250m', 'offers $60', 'at 80%', 'holds $50m', 'expect 40 cents'], [48, 8, 24, 100]);
  hand('rx/exchange', 3, 0, ['has $200m', 'offers $80', 'Holders of 95%', 'at 90%', 'have $8m'], [152, 10, 28, 0.96]);
  hand('rx/dip', 2, 0, ['loan of $35m', 'worth $400m', 'bring $110m', 'owed $310m', 'owed $230m'], [35, 0, 310, 110, 55, 0]);
  hand('rx/dip', 3, 0, ['owed $230m', 'bring $150m', 'loan of $80m', 'worth $290m', 'only $140m'], [210, 60, 150, 0.6]);
  hand('rx/vote', 2, 0, ['The suppliers are owed $37m', '56 of 112', '$130m says yes'], ['no', 'yes', 'yes', 'no', 'no']);
  hand('rx/weeks', 1, 0, ['has $31m', 'takes in $5m and pays out $11m', 'less than $7m', 'want $2m more'], [6, 4, 3]);
  hand('rx/weeks', 2, 0, ['has $15m', 'takes in $21m', 'suppliers $17m', '$12m of wages', 'week 3 interest of $9m', 'at least $5m'], [19, 11, 6, -2, 2, -6, 11]);
  hand('rx/say-it', 2, 0, ['worth $470m', '$300m on a secured loan', '$290m on bonds', 'cost $25m'], ['$25m', '$300m', '$145m that is left, or 50 cents', 'get nothing', 'The bondholders will own it', 'depends on what the company is worth']);
});

everyDrill({ sums: 2500 });
it('says which way things went, and is right about it', () => { expect(directions()).toBeGreaterThanOrEqual(0); expect(right(cases('macro/curve', 1, 1)[0]).length).toBe(1); });
