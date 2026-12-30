/**
 * Drills on founder finance, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting, matching and ordering there is a key written by hand.
 * - `hand` holds answers worked out on paper from the question alone, one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import { diagnose } from '~/core/check';
import type { Exercise, Level } from '~/core/exercise';
import { gaveUp } from '~/drills/founder/_kit';
import { drills as captable } from '~/drills/founder/captable';
import { drills as runway } from '~/drills/founder/runway';
import { drills as safe } from '~/drills/founder/safe';
import { drills as terms } from '~/drills/founder/terms';
import { drills as unit } from '~/drills/founder/unit';
import { drills as vc } from '~/drills/founder/vc';
import { amount, asked, drillBook, grid, near, pick, sum } from '../helpers/drillbook';

const { cases, same, chosen, sorted, matched, hand, everyDrill } = drillBook('founder', [...unit, ...captable, ...safe, ...terms, ...runway, ...vc], gaveUp);

/** What a group of customers brings in, month after month, when the same part of it leaves every month. The first month is paid by all of them. */
const overTime = (keep: number, leaves: number): number => { let all = 0, left = 1; for (let m = 0; m < 6000; m++) { all += keep * left; left *= 1 - leaves; } return all; };
/** An amount that was written out in full or in millions, in millions: "$600,000" and "$1.2m". */
const dollarsIn = (x: number): number => (x >= 1000 ? x / 1e6 : x);
/** The rows of the table above a question, without the empty cells. */
const table = (t: Exercise): number[][] => (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((r) => r.slice(1).filter((x) => x !== '').map((x) => amount(String(x)))) : []));

// ------------------------------------------------------------------------------------------------ one customer, one order

describe('unit economics', () => {
  it('what a customer is worth', () => {
    same('unit/worth', 1, (t) => { const [pays, serve, leaves] = pick(t.prompt, /pays (\$[\d,.]+) a month and costs (\$[\d,.]+) a month to serve\. ([\d.]+%) of the customers leave every month/); return [pays - serve, overTime(1, leaves), overTime(pays - serve, leaves)]; });
    same('unit/worth', 2, (t) => { const [pays, serve, leaves, cost] = pick(t.prompt, /pays (\$[\d,.]+) a month and costs (\$[\d,.]+) a month to serve\. ([\d.]+%) of the customers leave every month, and it costs (\$[\d,.]+) to win/), worth = overTime(pays - serve, leaves); return [worth, worth / cost, cost / (pays - serve)]; });
    same('unit/worth', 3, (t) => { const [pays, serve, cost, leaves] = pick(t.prompt, /pays (\$[\d,.]+) a month, costs (\$[\d,.]+) a month to serve, and cost (\$[\d,.]+) to win\. ([\d.]+%) of/), worth = overTime(pays - serve, leaves), most = (pays - serve) / cost / 3; near(overTime(pays - serve, most) / cost, 3, 'three times at the most that can leave'); return [worth / cost, worth / 3, most]; });
    for (const t of cases('unit/worth', 2)) expect(t.solution.answer.startsWith('Yes'), t.prompt).toBe(t.kind === 'number' && t.fields[1].answer >= 3 - 1e-9);
  });
  it('winning or serving', () => {
    const win = [/^Ads on a search site/, /calls possible customers/, /^A commission/, /trade show/, /for every friend/, /^An agency/, /list of possible customers/, /^Letters to/], serve = [/^The card fee/, /^Servers/, /help customers with/, /^Text messages/, /^Maps/, /^Storage/, /^A license/], none = [/^The rent/, /^The engineers/, /^The accountant/, /^The insurance/, /^The lawyer/, /^The yearly audit/];
    sorted('unit/where', 1, { win, serve });
    sorted('unit/where', 2, { win, serve, none });
  });
  it('one order', () => {
    same('unit/order', 1, (t) => { const cost = sum([/^Making/, /^Shipping/, /^Card fee/, /^Returns/].flatMap((re) => grid(t, re))), before = grid(t, /^Price/)[0] + cost, left = before + grid(t, /^Ads/)[0], [price, fixed] = pick(t.prompt, /for (\$[\d.]+)\. .* to cover (\$[\d,]+) of salaries/); near(grid(t, /^Price/)[0], price, 'the price'); return [before, left, fixed / left]; });
    same('unit/order', 2, (t) => {
      const [price, off, fee] = pick(t.prompt, /for (\$[\d.]+) and thinks about a sale with (\d+%) off\. The card fee is (\d+%)/), pays = [price, price - price * off], cards = pays.map((p) => p * fee), rest = [0, 1].map((i) => sum([/^Making/, /^Shipping/, /^Returns/].map((re) => grid(t, re)[i]))), before = pays.map((p, i) => p - cards[i] + rest[i]), ads = grid(t, /^Ads/);
      return [pays[1], ...cards.map((x) => -x), ...before, ...before.map((x, i) => x + ads[i])];
    });
    same('unit/order', 3, (t) => { const [price, make, ship, card, back, ads] = pick(t.prompt, /for (\$[\d.]+)\. .* costs (\$[\d.]+) to make, (\$[\d.]+) to ship, (\$[\d.]+) in card fees and (\$[\d.]+) in returns, .* takes (\$[\d.]+) of ads/), again = price - make - ship - card - back, first = again - ads; near(100 * first + 100 * (-first / again) * again, 0, 'a hundred new customers come out even'); return [first, again, -first / again]; });
    for (const t of cases('unit/order', 2)) if (t.kind === 'grid') { const left = grid(t, /^Left$/)[1]; expect(t.solution.answer, t.prompt).toContain(left < 0 ? 'it loses' : 'it leaves'); expect(/selling more makes it worse/.test(t.solution.say!)).toBe(left < 0); }
  });
  it('groups by month', () => {
    const answer = { worse: 'Each new group leaves faster than the one before, so the average will get worse', better: 'Each new group stays longer than the one before, so the average will get better', same: 'All of the groups behave the same, so the average is a fair picture' };
    const seen = new Set<string>();
    for (const level of [2, 3] as const) chosen('unit/groups', level, (t) => {
      const rows = table(t), part = rows.map((r) => r.map((x) => x / r[0])), at = (m: number) => part.filter((r) => r.length > m).map((r) => r[m]), way = (xs: number[]) => (xs.every((x, i) => i === 0 || Math.abs(x - xs[i - 1]) < 1e-9) ? 'same' : xs.every((x, i) => i === 0 || x < xs[i - 1] - 0.03) ? 'worse' : xs.every((x, i) => i === 0 || x > xs[i - 1] + 0.03) ? 'better' : 'mixed');
      expect(rows.map((r) => r.length)).toEqual([4, 3, 2, 1]);
      // The same answer in month 2 and in month 3, and nobody leaves late
      const w = way(at(1)); expect(way(at(2)), t.prompt).toBe(w); expect(w).not.toBe('mixed'); seen.add(`${level} ${w}`);
      for (const r of part) for (let i = 2; i < r.length; i++) expect(1 - r[1], t.prompt).toBeGreaterThan(r[i - 1] - r[i]);
      const [average] = pick(t.prompt, /on average, (\d+%) of its new customers/), seconds = at(1);
      if (level === 3) expect(Math.abs(sum(rows.slice(0, 3).map((r) => r[1])) / sum(rows.slice(0, 3).map((r) => r[0])) - average)).toBeLessThan(0.0051);
      expect(average).toBeGreaterThanOrEqual(Math.min(...seconds) - 0.0051); expect(average).toBeLessThanOrEqual(Math.max(...seconds) + 0.0051);
      return answer[w as keyof typeof answer];
    });
    expect(seen.size, 'every answer comes up at both levels').toBe(6);
  });
  it('what last year’s customers pay', () => {
    same('unit/retention', 1, (t) => { const [had, before, left, stay, after] = pick(t.prompt, /had (\d+) customers, and each of them paid (\$[\d,]+) a year\. (\d+) of them have left\. The other (\d+) .* now pay (\$[\d,]+) a year/); expect(had - left).toBe(stay); return [stay * after, 1 - left / had, (stay * after) / (had * before)]; });
    same('unit/retention', 2, (t) => { const [had, before, all] = pick(t.prompt, /had (\d+) customers who paid (\$[\d,]+) a year each, which is (\$[\d,]+)\./), [left] = grid(t, /^Left/), [less, low] = grid(t, /^Cut back/), [more, high] = grid(t, /^Bought more/); expect([left + less + more, had * before]).toEqual([had, all]); return [1 - (left * before + less * (before - low)) / all, 1 + (more * (high - before) - left * before - less * (before - low)) / all]; });
  });
  it('a ratio that looks too good', () => {
    same('unit/claim', 2, (t) => {
      const keeps = grid(t, /^Counted/), leaves = grid(t, /^Leave/), cost = grid(t, /^Cost/), worth = keeps.map((k, i) => overTime(k, leaves[i])), [says, pays, keep, now, claimed, full, ads] = pick(t.prompt, /worth ([\d.]+x) what .* Of the (\$[\d.]+) a customer pays each month, only (\$[\d.]+) is left .* groups ([\d.]+%) leave every month, where the claim says ([\d.]+%)\. .* costs (\$[\d,]+) to win a customer, where the claim says (\$[\d,]+)\./);
      expect([pays, keep, claimed, now, ads, full]).toEqual([...keeps, ...leaves, ...cost]); near(worth[0] / cost[0], says, 'the claim itself');
      return [...worth, ...worth.map((w, i) => w / cost[i]), ...cost.map((c, i) => c / keeps[i])];
    });
    same('unit/claim', 3, (t) => { const [ads, team, won, free, worth, claim] = pick(t.prompt, /spent (\$[\d,]+) on ads and (\$[\d,]+) on the people who sell\. (\d+) new customers came\. (\d+) of them were sent .* is worth (\$[\d,]+)\. .* gets ([\d.]+x)\./); near((worth * won) / ads, claim, 'the claim itself'); return [ads / won, (ads + team) / won, (ads + team) / (won - free), (worth * (won - free)) / (ads + team)]; });
  });
  it('marketplaces', () => {
    for (const t of cases('unit/market', 1)) if (t.kind === 'rapid') for (const q of t.items) { const [sales, part] = pick(q.ask, /buyers pay (\$[\d.]+m) a year, and it keeps (\$?[\d.]+[m%])\./); near(q.answer, q.unit === 'pct' ? part / sales : part * sales, q.ask); expect(/Its part is$/.test(q.ask)).toBe(q.unit === 'pct'); }
    same('unit/market', 2, (t) => { const [sales, take, fee, at] = pick(t.prompt, /does (\$[\d.]+m) a year.* It keeps ([\d.]+%) of it, .* card companies ([\d.]+%) of everything buyers pay\. .* sell for ([\d.]+x) their revenue/); return [sales * take, sales * (take - fee), at * sales * take]; });
    same('unit/market', 3, (t) => { const [sales, take, to, lose] = pick(t.prompt, /pay (\$[\d.]+m) a year .* it keeps ([\d.]+%)\. The founder wants to keep ([\d.]+%)\. .* about ([\d.]+%) of the total/), most = (to - take) / to; near(sales * (1 - most) * to, sales * take, 'even'); expect(t.solution.answer.startsWith('Yes')).toBe((1 - lose) * to > take); return [sales * take, sales * (1 - lose) * to, most]; });
  });

  hand('unit/worth', 1, 0, ['pays $85 a month', 'costs $20', '10% of the customers'], [65, 10, 650]);
  hand('unit/worth', 2, 0, ['pays $165 a month', 'costs $41', '5% of the customers', 'costs $620'], [2480, 4, 5]);
  hand('unit/worth', 3, 0, ['pays $120 a month', 'costs $36', 'cost $700', '2.5% of the customers'], [4.8, 1120, 0.04]);
  hand('unit/where', 1, 0, ['An agency that writes the ads', '$4.50 a month for each customer'], ['win', 'serve', 'win', 'win', 'serve', 'serve']);
  hand('unit/where', 2, 0, ['Letters to two thousand', '$25 for every friend', 'The insurance on the office'], ['serve', 'serve', 'win', 'none', 'win', 'none', 'win', 'none']);
  hand('unit/order', 1, 0, ['$15,000 of salaries', 'Price 80', 'Making it -22', 'Ads to win the order -25'], [37, 12, 1250]);
  hand('unit/order', 2, 0, ['for $100', '25% off', 'Making it -28 -28', 'Shipping -8 -8', 'average -9 -9', 'order -26 -26'], [75, -3, -2.25, 52, 27.75, 26, 1.75]);
  hand('unit/order', 3, 0, ['for $60', 'costs $16 to make', '$30 of ads'], [-6, 24, 0.25]);
  hand('unit/groups', 2, 0, ['February 100% 86%', 'March 100% 80%', 'April 100% 74%'], ['Each new group leaves faster']);
  hand('unit/groups', 3, 0, ['April 800 560', 'May 1,200 888', 'June 1,800 1,404'], ['Each new group stays longer']);
  hand('unit/retention', 1, 0, ['had 200 customers', 'paid $12,000', '28 of them have left', 'now pay $15,000'], [2_580_000, 0.86, 1.075]);
  hand('unit/retention', 2, 0, ['had 100 customers who paid $10,000', 'Cut back 15 8000', 'Bought more 70 12000'], [0.82, 0.96]);
  hand('unit/claim', 2, 0, ['worth 5x', 'Of the $30', 'only $25', 'costs $400', 'says $240'], [1200, 500, 5, 1.25, 8, 16]);
  hand('unit/claim', 3, 0, ['$18,000 on ads and $12,000 on the people', '200 new customers', '100 of them were sent', 'worth $900'], [90, 150, 300, 3]);
  hand('unit/market', 1, 0, ['Used bikes: buyers pay $110m a year, and it keeps 25%', 'Rented cameras'], [27.5, 13.5, 0.16, 0.27, 8.5]);
  hand('unit/market', 2, 0, ['does $110m a year', 'keeps 25%', 'card companies 2%', '5x their revenue'], [27.5, 25.3, 137.5]);
  hand('unit/market', 3, 0, ['pay $190m', 'keeps 18%', 'keep 20%', 'about 20% of the total'], [34.2, 30.4, 0.1]);
});

// ------------------------------------------------------------------------------------------------ who owns what

/** A round, by counting shares. The founders have 100. A pool that is made first is bigger the more shares the investor gets, and the price is lower the bigger the pool is, so it is worked out by going round until nothing moves. */
const roundOf = (amount: number, pre: number, pool: number, when: 'before' | 'after') => {
  let spare = 0, sold = amount / (pre / 100);
  if (when === 'before') for (let i = 0; i < 400; i++) { sold = amount / (pre / (100 + spare)); spare = pool * (100 + spare + sold); }
  else for (let i = 0; i < 400; i++) spare = pool * (100 + sold + spare);
  const all = 100 + spare + sold;
  return { founders: 100 / all, investor: sold / all, pool: spare / all, price: amount / sold };
};

describe('cap tables', () => {
  it('a first round', () => {
    same('captable/round', 1, (t) => { const [mine, money, pre] = pick(t.prompt, /You own ([\d.]+%) of .* puts (\$[\d.]+m) into .* at (\$[\d.]+m) pre-money/), now = roundOf(money, pre, 0, 'before'); expect(t.solution.say!).toContain(`the same as before, $${Math.round(mine * (pre + money) * now.founders * 1000) / 1000}m`); return [pre + money, now.investor, mine * now.founders]; });
    same('captable/round', 2, (t) => { const [you, other, money, pre] = pick(t.prompt, /You hold ([\d.]+) million shares and your partner ([\d.]+) million\. .* puts in (\$[\d.]+m) at (\$[\d.]+m) pre-money/), price = pre / (you + other), sold = money / price, all = you + other + sold; near(all * price, pre + money, 'all shares at the price'); expect([grid(t, /^Your shares/)[0], grid(t, /^Your partner/)[0]]).toEqual([you, other]); return [price, you / all, other / all, sold, sold / all, all]; });
  });
  it('before the money or after it', () => {
    for (const t of cases('captable/before', 1)) if (t.kind === 'rapid') for (const q of t.items) {
      const pre = q.ask.match(/^(\$[\d.]+m) at (\$[\d.]+m) pre-money\. They own$/), post = q.ask.match(/^(\$[\d.]+m) at (\$[\d.]+m) post-money\. They own$/), worth = q.ask.match(/^(\$[\d.]+m) for ([\d.]+%) of the company\. It is worth, pre-money$/);
      expect([pre, post, worth].filter(Boolean).length, q.ask).toBe(1);
      if (pre) near(q.answer, roundOf(amount(pre[1]), amount(pre[2]), 0, 'before').investor, q.ask);
      if (post) near(q.answer * amount(post[2]), amount(post[1]), q.ask);
      if (worth) near(roundOf(amount(worth[1]), q.answer, 0, 'before').investor, amount(worth[2]), q.ask);
    }
  });
  it('offers with options', () => {
    chosen('captable/options', 1, (t) => { if (t.kind !== 'choice') return ''; const part = t.options.map((o) => { const [get, all] = pick(o.text, /on ([\d,]+) shares of .* has ([\d.]+) million in all/); return get / (all * 1e6); }); return t.options[part.indexOf(Math.max(...part))].text; });
    same('captable/options', 2, (t) => { const [get, strike, all, sale] = pick(t.prompt, /options on ([\d,]+) shares\. .* is (\$[\d.]+)\. There are ([\d.]+) million shares in all, .* sold for (\$[\d.]+m) once/), each = (sale * 1e6) / (all * 1e6); return [get / (all * 1e6), each, get * each - get * strike]; });
  });
  it('what makes a part smaller', () => {
    const down = [/^The company sells new shares/, /^The board makes the option pool bigger/, /^The money from an old SAFE/, /to pay an adviser$/, /^A competitor is bought/], none = [/^Your co-founder sells/, /^A new engineer/, /^One investor sells/, /^Every share is split/, /^An employee uses options/, /^A newspaper/], up = [/^A co-founder leaves/, /buys back the shares of an early investor/, /the unused pool is cancelled$/, /^You buy the shares/];
    sorted('captable/whose', 1, { down, same: none });
    sorted('captable/whose', 2, { down, same: none, up });
  });
  it('who pays for the pool', () => {
    same('captable/pool', 2, (t) => { const [money, pre, pool] = pick(t.prompt, /puts in (\$[\d.]+m) at (\$[\d.]+m) pre-money\. .* in the end it is ([\d.]+%) of the company/), first = roundOf(money, pre, pool, 'before'), later = roundOf(money, pre, pool, 'after'); near(first.pool, pool, 'pool'); near(later.pool, pool, 'pool'); expect(grid(t, /^Option pool/)).toEqual([pool, pool]); expect(t.solution.say!).toContain(`really priced at $${Math.round(first.price * 100 * 1000) / 1000}m`); return [first.investor, later.investor, first.founders, later.founders]; });
    const best = new Set<string>();
    same('captable/pool', 3, (t) => {
      const [money, a, pa, b, pb] = pick(t.prompt, /two offers of (\$[\d.]+m)\. The first is at (\$[\d.]+m) pre-money, with an option pool of ([\d.]+%)\. The second is at (\$[\d.]+m) pre-money, with a pool of ([\d.]+%)\. .* how much of each price is really paid for the shares they already have/), first = roundOf(money, a, pa, 'before'), second = roundOf(money, b, pb, 'before'), wins = second.price > first.price ? 'second' : 'first', more = second.founders > first.founders ? 'second' : 'first';
      expect(a, t.prompt).toBeGreaterThan(b); expect(t.solution.answer.startsWith(`The ${wins} offer pays more for the shares they have`), t.prompt).toBe(true); expect(t.solution.say!).toContain(`So the ${wins} is the better price, ${wins === more ? 'and we also keep more' : 'although we keep a smaller part'}`); best.add(`${wins} ${more}`);
      // Hand out the same number of options after both rounds and cancel the rest: the founders own more after the better one, whatever that number is.
      for (const given of [0, 2, 5]) { const own = (r: typeof first) => 100 / (100 + given + (100 / r.founders / 100) * r.investor * 100); expect(own(wins === 'first' ? first : second), `${given} options`).toBeGreaterThan(own(wins === 'first' ? second : first)); }
      return [first.founders, second.founders, first.price * 100, second.price * 100];
    });
    expect([...best].sort(), 'sometimes the offer that leaves more is the worse price').toEqual(expect.arrayContaining(['first first', 'first second']));
  });
  it('earned by staying', () => {
    const earned = (stay: number): number => { let part = 0; for (let m = 1; m <= stay; m++) if (m <= 48) part += 1 / 48; return stay < 12 ? 0 : part; };
    for (const t of cases('captable/vest', 1)) if (t.kind === 'rapid') for (const q of t.items) near(q.answer, earned(/five years/.test(q.ask) ? 60 : pick(q.ask, /^After (\d+) months$/)[0]), q.ask);
    same('captable/vest', 2, (t) => { const [you, other, stay] = pick(t.prompt, /You got ([\d.]+) million shares and your partner ([\d.]+) million\. .* After (\d+) months your partner quits/), keep = other * earned(stay); return [keep, keep / (keep + you), you / (keep + you)]; });
  });

  hand('captable/round', 1, 0, ['You own 50%', 'puts $6m', 'at $34m pre-money'], [40, 0.15, 0.425]);
  hand('captable/round', 2, 0, ['hold 6.6 million', 'partner 1.4 million', '$7.5m at $30m pre-money'], [3.75, 0.66, 0.14, 2, 0.2, 10]);
  hand('captable/before', 1, 0, ['$3m for 10%', '$2m for 40%', '$1m at $9m pre-money', '$3m at $30m post-money', '$3m at $15m post-money', '$8m at $24m pre-money'], [27, 3, 0.1, 0.1, 0.2, 0.25]);
  hand('captable/options', 1, 0, ['four job offers'], ['Options on 40,000 shares of a chip designer']);
  hand('captable/options', 2, 0, ['on 95,000 shares', 'is $0.20', '5 million shares', 'sold for $75m'], [0.019, 15, 1_406_000]);
  hand('captable/whose', 1, 0, ['split into ten', 'pay an adviser'], ['same', 'down', 'same', 'down', 'same', 'down']);
  hand('captable/whose', 2, 0, ['A co-founder leaves after six months', 'pool bigger'], ['up', 'same', 'down', 'up', 'same', 'down', 'same']);
  hand('captable/pool', 2, 0, ['$3m at $17m pre-money', 'it is 8% of the company'], [0.15, 0.138, 0.77, 0.782]);
  hand('captable/pool', 3, 0, ['two offers of $6m', 'at $24m pre-money', 'pool of 14%', 'at $18m pre-money', 'pool of 12%'], [0.66, 0.63, 19.8, 15.12]);
  hand('captable/vest', 1, 0, ['After five years', 'After 36 months', 'After 6 months'], [1, 0.75, 0.5, 0.25, 0.875, 0]);
  hand('captable/vest', 2, 0, ['got 2 million', 'your partner 4 million', 'After 36 months'], [3, 0.6, 0.4]);
});

// ------------------------------------------------------------------------------------------------ money now, shares later

/** SAFEs, by counting shares. The founders have 100. The price of each SAFE hangs on how many shares the others get, so it is worked out by going round until nothing moves. */
const safesOf = (safes: { amount: number; cap: number; off?: number }[], kind: 'pre' | 'post', round: { money: number; pre: number; pool?: number }) => {
  let got = safes.map(() => 0), spare = 0, sold = 0, price = 0;
  for (let i = 0; i < 600; i++) {
    const early = 100 + sum(got); price = round.pre / (early + spare); sold = round.money / price; spare = (round.pool ?? 0) * (early + spare + sold);
    got = safes.map((s) => s.amount / Math.min(s.cap / (kind === 'post' ? early : 100), price * (1 - (s.off ?? 0))));
  }
  const early = 100 + sum(got), all = early + spare + sold;
  return { before: { founders: 100 / early, safes: got.map((x) => x / early) }, after: { founders: 100 / all, safes: got.map((x) => x / all), investor: sold / all, pool: spare / all }, price, early, paid: safes.map((s, i) => s.amount / got[i]) };
};

describe('SAFEs and notes', () => {
  it('what is true of a SAFE and of a note', () => {
    sorted('safe/which', 1, { note: [/^It adds interest/, /^There is a date by which/, /paid along with the other loans$/, /^After two years the investor is owed more/], safe: [/^The investor can wait for years/, /all of its loans are paid first$/, /exactly what was paid in$/], both: [/^It turns into shares at the next/, /^It can have a cap/, /^It can give a discount/, /^The money comes in before/, /often forget to count$/] });
  });
  it('one SAFE and one round', () => {
    same('safe/owns', 1, (t) => { const [amount, cap, money, pre] = pick(t.prompt, /puts (\$[\d,.]+m?) into .* of (\$[\d.]+m), post-money\. .* puts in (\$[\d.]+m) at (\$[\d.]+m) pre-money/), n = safesOf([{ amount: dollarsIn(amount), cap }], 'post', { money, pre }); return [n.before.safes[0], n.after.safes[0], n.after.founders]; });
  });
  it('the two kinds of cap', () => {
    same('safe/owns', 2, (t) => { const [a, ca, b, cb] = pick(t.prompt, /The first puts in (\$[\d,.]+m?) at a cap of (\$[\d.]+m), and the second (\$[\d,.]+m?) at a cap of (\$[\d.]+m)\./), safes = [{ amount: dollarsIn(a), cap: ca }, { amount: dollarsIn(b), cap: cb }], post = safesOf(safes, 'post', { money: 1, pre: 500 }).before, pre = safesOf(safes, 'pre', { money: 1, pre: 500 }).before; expect(pre.founders, 'the older kind costs less').toBeGreaterThan(post.founders); return [post.safes[0], pre.safes[0], post.safes[1], pre.safes[1], post.founders, pre.founders]; });
  });
  it('the cap or the discount', () => {
    for (const t of cases('safe/lower', 1)) if (t.kind === 'rapid') { const [cap, off] = pick(t.prompt, /cap of (\$[\d.]+m), post-money, and a discount of ([\d.]+%)/), used = new Set<string>(); for (const q of t.items) { const [pre] = pick(q.ask, /^The round is at (\$[\d.]+m)$/), n = safesOf([{ amount: 0.5, cap, off }], 'post', { money: 1, pre }); near(q.answer, n.paid[0] * n.early, q.ask); used.add(n.paid[0] < n.price * (1 - off) - 1e-9 ? 'cap' : 'discount'); } expect(used.size, 'both are used').toBe(2); }
    const used = new Set<string>();
    same('safe/lower', 2, (t) => {
      const [amount, cap, off, pre] = pick(t.prompt, /SAFE for (\$[\d,.]+m?) in .* cap of (\$[\d.]+m), post-money, and a discount of ([\d.]+%)\. .* priced at (\$[\d.]+m) pre-money/), n = safesOf([{ amount: dollarsIn(amount), cap, off }], 'post', { money: 1, pre }), by = n.paid[0] < n.price * (1 - off) - 1e-9 ? 'cap' : 'discount';
      let low = 0, high = 1000; for (let i = 0; i < 80; i++) { const mid = (low + high) / 2; if (mid * (1 - off) < cap) low = mid; else high = mid; }
      expect(t.solution.answer, t.prompt).toMatch(new RegExp(`^The ${by} counts`)); used.add(by);
      return [n.paid[0] * n.early, n.before.safes[0], low];
    });
    expect(used.size).toBe(2);
  });
  it('several SAFEs and a round', () => {
    for (const level of [2, 3] as const) same('safe/stack', level, (t) => {
      const safes = [...t.prompt.matchAll(/(\$[\d,.]+m?) at (\$[\d.]+m)(?=,| and|\. The founders)/g)].map((m) => ({ amount: dollarsIn(amount(m[1])), cap: amount(m[2]) })), [money, pre] = pick(t.prompt, /investor puts in (\$[\d.]+m) at (\$[\d.]+m) pre-money/), pool = level === 3 ? pick(t.prompt, /option pool of ([\d.]+%)/)[0] : 0, n = safesOf(safes, 'post', { money, pre, pool });
      expect(safes.length).toBe(level); near(n.after.pool, pool, 'the pool'); if (pool) expect(grid(t, /^New option pool/)).toEqual([pool]);
      return [...safes.flatMap((_, i) => [n.before.safes[i], n.after.safes[i]]), n.before.founders, n.after.founders, n.after.investor];
    });
  });
  it('sold before any round', () => {
    for (const t of cases('safe/sale', 2)) if (t.kind === 'rapid') { const [put, cap] = pick(t.prompt, /put (\$[\d,.]+m?) into .* cap of (\$[\d.]+m), post-money/), money = dollarsIn(put); for (const q of t.items) { const sale = dollarsIn(pick(q.ask, /^Sold for (\$[\d,.]+m?)$/)[0]); let own = 0; for (let i = 0; i < 200; i++) own = money / (cap / (100 + own)); near(q.answer, 1e6 * Math.max(Math.min(money, sale), (sale * own) / (100 + own)), `${t.prompt} ${q.ask}`); } }
  });
  it('a note with interest', () => {
    const grown = (amount: number, rate: number, months: number): number => { let owed = amount; for (let m = 0; m < months; m++) owed += (amount * rate) / 12; return owed; };
    same('safe/note', 2, (t) => { const [lent, rate, months, price, off] = pick(t.prompt, /lends .* (\$[\d,.]+m?) on a convertible note at ([\d.]+%) a year, .* After (\d+) months new investors pay (\$[\d.]+) a share, .* discount of ([\d.]+%)/), owed = grown(dollarsIn(lent) * 1e6, rate, months), pays = price - price * off; return [owed, pays, owed / pays]; });
    const used = new Set<boolean>();
    same('safe/note', 3, (t) => { const [lent, rate, months, price, off, cap, old] = pick(t.prompt, /lends .* (\$[\d,.]+m?) on a convertible note at ([\d.]+%) a year, .* After (\d+) months new investors pay (\$[\d.]+) a share, .* lower of two prices: ([\d.]+%) off .* cap of (\$[\d.]+m) shared out over the ([\d.]+) million shares/), owed = grown(dollarsIn(lent) * 1e6, rate, months), one = price - price * off, two = cap / old; used.add(one < two); expect(t.solution.answer).toContain(one < two ? 'the discount gives the lower price' : 'the cap gives the lower price'); return [owed, one, two, owed / Math.min(one, two)]; });
    expect(used.size).toBe(2);
  });

  hand('safe/which', 1, 0, ['Which of these is true of a SAFE'], ['safe', 'note', 'both', 'safe', 'both', 'note', 'both']);
  hand('safe/owns', 1, 0, ['puts $600,000', 'of $4m, post-money', 'puts in $3m at $12m pre-money'], [0.15, 0.12, 0.68]);
  hand('safe/owns', 2, 0, ['puts in $1.2m at a cap of $8m', 'second $800,000 at a cap of $10m'], [0.15, 0.122, 0.08, 0.065, 0.77, 0.813]);
  hand('safe/lower', 1, 0, ['cap of $15m', 'discount of 25%', 'at $16m', 'at $12m', 'at $36m', 'at $32m', 'at $14m'], [12, 9, 15, 15, 10.5]);
  hand('safe/lower', 2, 0, ['for $800,000', 'cap of $20m', 'discount of 20%', 'at $50.5m pre-money'], [20, 0.04, 25]);
  hand('safe/stack', 2, 0, ['$250,000 at $5m and $300,000 at $6m', '$6m at $24m pre-money'], [0.05, 0.04, 0.05, 0.04, 0.9, 0.72, 0.2]);
  hand('safe/stack', 3, 0, ['$300,000 at $5m, $600,000 at $10m and $750,000 at $15m', '$10m at $40m pre-money', 'pool of 10%'], [0.06, 0.042, 0.06, 0.042, 0.05, 0.035, 0.83, 0.581, 0.2]);
  hand('safe/sale', 2, 0, ['put $1.5m', 'cap of $15m', 'Sold for $45m', 'Sold for $900,000'], [4_500_000, 1_500_000, 3_000_000, 1_500_000, 900_000]);
  hand('safe/note', 2, 0, ['$600,000 on a convertible note at 8%', 'After 18 months', '$4.80 a share', 'discount of 20%'], [672_000, 3.84, 175_000]);
  hand('safe/note', 3, 0, ['$400,000 on a convertible note at 6%', 'After 30 months', '$3 a share', '20% off', 'cap of $5m', '4 million shares'], [460_000, 2.4, 1.25, 368_000]);
});

// ------------------------------------------------------------------------------------------------ the terms

/** What one investor takes: the money back, a part of the price, both, or both up to a limit. */
const investor = (sale: number, amount: number, part: number, o: { multiple?: number; both?: boolean; limit?: number } = {}): number => {
  const first = Math.min(sale, amount * (o.multiple ?? 1)), plain = part * sale;
  return Math.max(plain, o.both ? Math.min(first + part * (sale - first), Math.max(first, (o.limit ?? Infinity) * amount)) : first);
};
/** The price at which something changes, by halving. `below` is true for every price under it. */
const turning = (below: (price: number) => boolean, low = 0, high = 1e5): number => { for (let i = 0; i < 120; i++) { const mid = (low + high) / 2; if (below(mid)) low = mid; else high = mid; } return low; };

describe('deal terms', () => {
  it('the money back or a part', () => {
    for (const t of cases('terms/plain', 1)) if (t.kind === 'rapid') { const [money, part] = pick(t.prompt, /put (\$[\d.]+m) into .* for ([\d.]+%) of it, with a 1x non-participating/); for (const q of t.items) near(q.answer, investor(pick(q.ask, /^Sold for (\$[\d.]+m)$/)[0], money, part), `${t.prompt} ${q.ask}`); }
    const seen = new Set<string>();
    same('terms/plain', 2, (t) => {
      const [money, part, multiple, mine, sale] = pick(t.prompt, /put (\$[\d.]+m) into .* for ([\d.]+%) of it, with an? ([\d.]+x) non-participating .* You own ([\d.]+%) of the common shares, .* is sold for (\$[\d.]+m)\./), got = investor(sale, money, part, { multiple }), turn = turning((p) => part * p < money * multiple);
      expect(/we are above it/.test(t.solution.say!), t.prompt).toBe(sale > turn); seen.add(sale > turn ? 'shares' : 'money'); if (sale < turn) expect(amount(t.solution.say!.match(/I would have had (\$[\d,.]+m?)\./)![1]) % 1e6, t.prompt).toBeGreaterThan(0);
      return [got, mine * (sale - got) * 1e6, turn];
    });
    expect(seen.size).toBe(2);
  });
  it('paid twice', () => {
    same('terms/twice', 2, (t) => { const [money, part, sale] = pick(t.prompt, /puts (\$[\d.]+m) into .* for ([\d.]+%) of it\. .* sold for (\$[\d.]+m), with/), one = investor(sale, money, part), two = investor(sale, money, part, { both: true }); expect(/It goes on costing the same amount however high/.test(t.solution.say!)).toBe(part * sale > money); return [one, two, sale - one, sale - two]; });
    same('terms/twice', 3, (t) => {
      const [money, part, limit] = pick(t.prompt, /puts (\$[\d.]+m) into .* for ([\d.]+%) of it, .* stops at ([\d.]+x) the money/), sales = t.kind === 'grid' ? t.rows.map((r) => pick(r.label, /^Sold for (\$[\d,.]+m)$/)[0]) : [], held = sales.map((s) => investor(s, money, part, { both: true, limit })), free = sales.map((s) => investor(s, money, part, { both: true }));
      near(held[0], free[0], 'the limit changes nothing at the lowest price'); near(held[1], limit * money, 'it holds at the middle one'); near(held[2], part * sales[2], 'shares are better at the highest'); expect(free[1]).toBeGreaterThan(held[1]); expect(held[2]).toBeGreaterThan(limit * money);
      return sales.flatMap((_, i) => [free[i], held[i]]);
    });
  });
  it('two offers', () => {
    const best = new Set<string>();
    same('terms/offers', 3, (t) => {
      const [money, a, multiple, b, sale] = pick(t.prompt, /two offers of (\$[\d.]+m)\. The first is at (\$[\d.]+m) pre-money, with an? ([\d.]+x) participating .* The second is at (\$[\d.]+m) pre-money, .* sell the company for (\$[\d.]+m)\./), first = (s: number) => s - investor(s, money, money / (a + money), { multiple, both: true }), second = (s: number) => s - investor(s, money, money / (b + money));
      const wins = first(sale) > second(sale) ? 'first' : 'second'; best.add(wins); expect(t.solution.answer, t.prompt).toMatch(new RegExp(`^The ${wins} offer is better in this sale`)); expect(/I would take it, and still ask/.test(t.solution.say!)).toBe(wins === 'first');
      return [first(sale), second(sale), turning((p) => first(p) <= second(p))];
    });
    expect(best.size, 'each of the two is better sometimes').toBe(2);
  });
  it('a cheaper round', () => {
    const read = (t: Exercise) => { const [others, old, had, sold, now] = pick(t.prompt, /hold ([\d.]+) million shares, .* paid (\$[\d.]+) a share for ([\d.]+) million more\. Now the company sells ([\d.]+) million new shares to a new investor at only (\$[\d.]+) each/); expect(now, t.prompt).toBeLessThan(old); return { others, old, had, sold, now, all: others + had }; };
    same('terms/down', 2, (t) => { const v = read(t), has = (v.had * v.old) / v.now; return [has, v.others / (v.others + has + v.sold), v.others / (v.all + v.sold)]; });
    same('terms/down', 3, (t) => { const v = read(t); expect(pick(t.prompt, /counts all ([\d.]+) million shares/)[0]).toBeCloseTo(v.all, 9); const to = (v.old * v.all + v.sold * v.now) / (v.all + v.sold), mild = (v.had * v.old) / to, hard = (v.had * v.old) / v.now; expect(mild).toBeLessThan(hard); return [to, v.now, mild, hard, v.others / (v.others + mild + v.sold), v.others / (v.others + hard + v.sold)]; });
  });
  it('who is paid first', () => {
    same('terms/first', 2, (t) => { const [early, late, sale] = pick(t.prompt, /raised (\$[\d.]+m) in a first round and (\$[\d.]+m) in a second one\. .* sold for (\$[\d.]+m), with/), part = sale / (early + late); expect(part, 'not enough for both').toBeLessThan(1); expect(sale).toBeGreaterThan(late); return [late, late * part, sale - late, early * part, 0, 0]; });
  });
  it('the words of a term sheet', () => {
    matched('terms/words', 1, [
      [/^Liquidation preference$/, 'The investor is paid before the common shares when the company is sold'], [/^Participation$/, 'The investor takes the money back first, and then a part of the rest as well'], [/^Pro rata right$/, 'The investor may buy enough of the next round to keep the same part of the company'],
      [/^Full ratchet$/, 'If a later round is cheaper, the investor is treated as if it had paid that price from the start'], [/^Weighted average$/, 'If a later round is cheaper, the investor’s price comes down a little, and less for a small round'], [/^Protective provisions$/, 'A list of things that the company cannot do without a yes from the investors'],
      [/^Drag-along$/, 'If enough of the owners agree to sell the company, the others have to sell too'], [/^No-shop$/, 'For some weeks after signing, the founders may not look for another investor'], [/^Vesting$/, 'The founders earn their shares by staying, and lose what is left if they quit'],
    ]);
  });

  hand('terms/plain', 1, 0, ['put $4m', 'for 16% of it', 'Sold for $2m', 'Sold for $125m'], [2, 4, 8, 4, 20]);
  hand('terms/plain', 2, 0, ['put $6m', 'for 12.5% of it', '2x non-participating', 'You own 5%', 'sold for $24m'], [12, 600_000, 96]);
  hand('terms/twice', 2, 0, ['puts $6m', 'for 25% of it', 'sold for $96m'], [24, 28.5, 72, 67.5]);
  hand('terms/twice', 3, 0, ['puts $5m', 'for 10% of it', 'stops at 2x'], [6, 6, 13.6, 10, 29.5, 25]);
  hand('terms/offers', 3, 0, ['two offers of $12m', 'at $48m pre-money', '1.5x participating', 'at $36m pre-money', 'for $192m'], [139.2, 144, 288]);
  hand('terms/down', 2, 0, ['hold 11 million', 'paid $6 a share for 4 million', 'sells 5 million', 'only $4 each'], [6, 0.5, 0.55]);
  hand('terms/down', 3, 0, ['hold 8 million', 'paid $5 a share for 1.5 million', 'sells 4 million', 'only $1.50 each'], [3.963, 1.5, 1.893, 5, 0.576, 0.471]);
  hand('terms/words', 1, 0, ['a [[term sheet]]'], ['For some weeks after signing, the founders may not look for another investor', 'If enough of the owners agree to sell the company, the others have to sell too', 'The investor takes the money back first, and then a part of the rest as well', 'A list of things that the company cannot do without a yes from the investors', 'The investor is paid before the common shares when the company is sold']);
  hand('terms/first', 2, 0, ['raised $6m in a first round and $9m', 'sold for $11m'], [9, 6.6, 2, 4.4, 0, 0]);
});

// ------------------------------------------------------------------------------------------------ how long the money lasts

/** Spends the money a hundredth of a month at a time until it is gone. */
const lasts = (cash: number, loses: number): number => { let left = cash, steps = 0; while (left > 1e-9 && steps < 1e5) { left -= loses / 100; steps++; } return steps / 100; };
/** Month by month until sales cover the costs. */
const climb = (sales: number, growth: number, costs: number) => { let now = sales, lost = 0, month = 1; while (now < costs && month < 500) { lost += costs - now; now *= 1 + growth; month++; } return { month, lost }; };

describe('runway', () => {
  it('months left', () => {
    for (const t of cases('runway/months', 1)) if (t.kind === 'rapid') for (const q of t.items) { const [cash, out] = pick(q.ask, /^(\$[\d,.]+m?) in the bank\. (\$[\d,.]+) goes out each month/), [inn] = /nothing comes in$/.test(q.ask) ? [0] : pick(q.ask, /and (\$[\d,.]+) comes in$/); expect(Math.abs(q.answer - lasts(dollarsIn(cash) * 1e6, out - inn)), q.ask).toBeLessThan(0.011); }
    same('runway/months', 2, (t) => { const [cash, out, inn, people, each] = pick(t.prompt, /has (\$[\d,.]+m?) in the bank\. (\$[\d,.]+) goes out each month, and (\$[\d,.]+) comes in\. .* hire (\d+) people right away, at (\$[\d,.]+) a month each/), had = dollarsIn(cash) * 1e6, now = had / (out - inn), then = had / (out - inn + people * each); expect(Math.abs(lasts(had, out - inn + people * each) - then)).toBeLessThan(0.011); expect(then - 12, 'there is still time').toBeGreaterThanOrEqual(1); return [now, then, then - 6 - 6]; });
  });
  it('cut now or later', () => {
    same('runway/cut', 2, (t) => { const [cash, loses, less] = pick(t.prompt, /has (\$[\d,.]+m?) in the bank and loses (\$[\d,.]+) a month\. .* cut costs by (\$[\d,.]+) a month/), had = dollarsIn(cash) * 1e6, waits = t.kind === 'grid' ? t.rows.map((r) => (r.label === 'Cut now' ? 0 : pick(r.label, /^Cut in (\d+) months?$/)[0])) : []; expect(grid(t, /^Cut now/)[0]).toBeCloseTo(had, 4); return waits.flatMap((w) => { let left = had; for (let m = 0; m < w; m++) left -= loses; return w ? [left, left / (loses - less)] : [left / (loses - less)]; }); });
  });
  it('what the growth cost', () => {
    chosen('runway/multiple', 1, (t) => { if (t.kind !== 'choice') return ''; const got = t.options.map((o) => { const [burned, added] = pick(o.text, /burned (\$[\d.]+m) and added (\$[\d.]+m)$/); return added / burned; }); return t.options[got.indexOf(Math.max(...got))].text; });
    same('runway/multiple', 2, (t) => { const [start, sold, left, burned] = pick(t.prompt, /year with (\$[\d.]+m) of .* It sold (\$[\d.]+m) of .* used to pay (\$[\d,.]+m?) left\. .* it burned (\$[\d.]+m) of cash/), gone = dollarsIn(left); expect(amount(t.solution.say!.match(/the ([\d.]+%) of revenue that left/)![1])).toBeCloseTo(gone / start, 3); return [sold - gone, burned / (sold - gone), burned / (sold - gone / 2)]; });
  });
  it('growing out of a loss', () => {
    same('runway/growth', 2, (t) => { const [cash, sales, growth, costs] = pick(t.prompt, /has (\$[\d,]+) in the bank\. It sells (\$[\d,]+) this month, and sales grow by ([\d.]+%) .* Costs are (\$[\d,]+) a month/), second = sales + sales * growth, third = second + second * growth, one = cash - (costs - sales), two = one - (costs - second); expect(grid(t, /^This month/)[0]).toBeCloseTo(sales, 4); expect(third, 'still a loss in the third month').toBeLessThan(costs); return [one, second, two, third, two - (costs - third)]; });
    const seen = new Set<string>();
    same('runway/growth', 3, (t) => { const [sales, growth, costs, cash] = pick(t.prompt, /sells (\$[\d,]+) in month 1, and sales grow by ([\d.]+%) every month after that\. Costs are (\$[\d,]+) a month and stay there\. It has (\$[\d,]+) in the bank/), c = climb(sales, growth, costs), makes = cash > c.lost; seen.add(makes ? 'yes' : 'no'); expect(t.solution.answer.startsWith(makes ? 'Yes' : 'No'), t.prompt).toBe(true); near(amount(t.solution.say!.match(/we need only about (\$[\d,]+),/)![1]) / 1000, Math.round(climb(sales, growth, costs * 0.9).lost / 1000), 'with a tenth less'); return [c.month, c.lost, cash - c.lost]; });
    expect(seen.size).toBe(2);
  });
  it('once or every month', () => {
    const every = [/do not replace them$/, /cheaper office$/, /pays every month$/, /and nobody leaves$/, /cheaper supplier$/, /ads that brought nobody in$/], once = [/finally pay their bills$/, /whole year in advance$/, /lend you money until the next round$/, /^You sell the desks/, /^The tax office/, /^You sell shares in a new round$/], none = [/value of old computers$/, /more stock options$/, /worth twice as much$/, /probably sign next quarter$/, /60 days to pay$/];
    sorted('runway/helps', 1, { every, once });
    sorted('runway/helps', 2, { every, once, none });
  });

  hand('runway/months', 1, 0, ['$1.8m in the bank. $550,000 goes out each month, and $400,000 comes in', '$3m in the bank. $120,000 goes out each month, and nothing comes in'], [12, 10, 24, 25, 20]);
  hand('runway/months', 2, 0, ['has $3.5m', '$450,000 goes out', '$350,000 comes in', 'hire 4 people', 'at $10,000 a month each'], [35, 25, 13]);
  hand('runway/cut', 2, 0, ['has $2.24m', 'loses $280,000 a month', 'by $140,000 a month', 'Cut in 2 months', 'Cut in 5 months'], [16, 1_680_000, 12, 840_000, 6]);
  hand('runway/multiple', 1, 0, ['Which one got the most for its money'], ['The security company']);
  hand('runway/multiple', 2, 0, ['with $20m', 'sold $6.5m', 'used to pay $5m', 'burned $6m'], [1.5, 4, 1.5]);
  hand('runway/growth', 2, 0, ['has $650,000', 'sells $150,000', 'grow by 50%', 'Costs are $420,000'], [380_000, 225_000, 185_000, 337_500, 102_500]);
  hand('runway/growth', 3, 0, ['sells $150,000 in month 1', 'grow by 5%', 'Costs are $240,000', 'has $350,000'], [11, 513_316, -163_316]);
  hand('runway/helps', 1, 0, ['which bring in money only once'], ['every', 'once', 'every', 'every', 'once', 'once']);
  hand('runway/helps', 2, 0, ['which bring in no cash today'], ['every', 'none', 'once', 'none', 'every', 'every', 'once']);
});

// ------------------------------------------------------------------------------------------------ how a fund thinks

describe('venture funds', () => {
  it('paying back the whole fund', () => {
    for (const t of cases('vc/whole', 1)) if (t.kind === 'rapid') for (const q of t.items) { const [size, owns] = pick(q.ask, /^An? (\$[\d.]+m) fund that owns ([\d.]+%)$/); near(q.answer * owns, size, q.ask); }
    same('vc/whole', 2, (t) => { const [size, owns, a, b, offer] = pick(t.prompt, /^An? (\$[\d.]+m) fund owns ([\d.]+%) of .* first of them sells ([\d.]+%) of the company and the second ([\d.]+%)\. .* offers (\$[\d.]+m) for the company/); let held = 100 * owns, all = 100; for (const part of [a, b]) all = all / (1 - part); const end = held / all; held = end * offer; expect(held, 'next to nothing for the fund').toBeLessThan(0.121 * size); return [end, turning((p) => p * end < size), held]; });
  });
  it('what the winners bring', () => {
    same('vc/winners', 2, (t) => { const [size, check, all, failed, back, target] = pick(t.prompt, /^An? (\$[\d.]+m) fund puts (\$[\d.]+m) into each of (\d+) young companies\. .* In the end (\d+) of them fail .*, (\d+) give back .* bring back ([\d.]+x) its size/), won = all - failed - back; near(check * all, size, 'all of the fund is invested'); expect(t.prompt).toContain(` ${won} did very well`); expect(failed, 'most of the money is lost').toBeGreaterThan(0.44 * all); return [failed * check, back * check, back * check, won * check, target * size - back * check, target * size]; });
  });
  it('the price a fund can pay', () => {
    // From the other end: at that price, does the investor get what was asked for?
    const check = (t: Exercise, pre: number, money: number, times: number, exit: number, off: number) => near((money / (pre + money)) * (1 - off) * exit, money * times, t.prompt);
    same('vc/price', 2, (t) => { const [money, times, exit] = pick(t.prompt, /puts (\$[\d.]+m) into .* wants (\d+) times the money back .* sold for (\$[\d,.]+m), and/), pre = turning((p) => (money / (p + money)) * exit > money * times); check(t, pre, money, times, exit, 0); return [(money * times) / exit, pre]; });
    same('vc/price', 3, (t) => { const [money, times, exit, off] = pick(t.prompt, /puts (\$[\d.]+m) into .* wants (\d+) times the money back .* sold for (\$[\d,.]+m), and .* will take ([\d.]+%) off/), pre = turning((p) => (money / (p + money)) * (1 - off) * exit > money * times); check(t, pre, money, times, exit, off); return [(money * times) / exit, money / (pre + money), pre]; });
  });
  it('after the managers', () => {
    same('vc/fees', 2, (t) => { const [size, fee, carry, good, bad] = pick(t.prompt, /^An? (\$[\d.]+m) fund runs for ten years\. .* a fee of ([\d.]+%) of .* they also get ([\d.]+%) of the profit, .* What if (\$[\d,.]+m) comes back\? And if it is only (\$[\d.]+m)\?/); let fees = 0; for (let y = 0; y < 10; y++) fees += fee * size; const cut = [good, bad].map((x) => (x > size ? carry * (x - size) : 0)); expect(bad).toBeLessThan(size); expect(cut[0]).toBeGreaterThan(0); return [fees, fees, ...cut, good - cut[0], bad - cut[1], (good - cut[0]) / size, (bad - cut[1]) / size]; });
  });
  it('all of a small one or a part of a big one', () => {
    same('vc/alone', 2, (t) => { const own = /^You own all of/.test(t.prompt) ? 1 : pick(t.prompt, /^You own ([\d.]+%) of/)[0], [alone, ...rounds] = pick(t.prompt, /sold for (\$[\d.]+m) one day\. .* which sell ([\d.]+%), ([\d.]+%) and ([\d.]+%) of the company/); let all = 100; for (const part of rounds) all /= 1 - part; const end = (100 * own) / all; return [own * alone, end, turning((p) => p * end < own * alone)]; });
  });
  it('who fits a fund', () => {
    sorted('vc/fits', 1, { fund: [/^An app for paying friends/, /^A new battery/, /^A drug/, /^Software that every hospital/, /^Each dollar of ads/], own: [/^A bakery/, /^An agency/, /next thirty years$/, /^Software for the 400 harbors/, /^An online shop/, /^A cleaning company/] });
  });

  hand('vc/whole', 1, 0, ['A $60m fund that owns 12.5%', 'A $300m fund that owns 16%', 'A $150m fund that owns 25%'], [480, 1875, 250, 400, 600]);
  hand('vc/whole', 2, 0, ['A $120m fund owns 20%', 'sells 10% of the company and the second 20%', 'offers $15m'], [0.144, 833.3, 2.16]);
  hand('vc/winners', 2, 0, ['A $150m fund puts $5m into each of 30', '24 of them fail', '4 give back', '2 did very well', '3x its size'], [120, 20, 20, 10, 430, 450]);
  hand('vc/price', 2, 0, ['puts $8m', 'wants 10 times', 'sold for $500m'], [0.16, 42]);
  hand('vc/price', 3, 0, ['puts $10m', 'wants 12 times', 'sold for $600m', 'take 40% off'], [0.2, 0.333, 20]);
  hand('vc/fees', 2, 0, ['A $50m fund', 'fee of 2%', '20% of the profit', 'What if $100m comes back', 'only $35m'], [10, 10, 10, 0, 90, 35, 1.8, 0.7]);
  hand('vc/alone', 2, 0, ['You own all of', 'sold for $10m', '15%, 20% and 15%'], [10, 0.578, 17.3]);
  hand('vc/fits', 1, 0, ['compare notes with friends'], ['own', 'own', 'fund', 'own', 'fund', 'fund']);
});

// ------------------------------------------------------------------------------------------------ mistakes that the app has to recognise

describe('names the usual mistakes', () => {
  /** A wrong answer to the first question of a level, worked out on paper from the question (the numbers are in the lines of `hand`), and words that the app has to answer it with. */
  type Slip = [at: RegExp, wrong: number, says: RegExp, cell?: number];
  const slips = (id: string, level: Level, ...all: Slip[]): void => it(`${id} ${level}`, () => {
    const t = cases(id, level, 1)[0];
    for (const [at, wrong, says, cell = 0] of all) {
      const f = t.kind === 'number' ? t.fields.find((x) => at.test(x.label)) : t.kind === 'grid' ? t.rows.find((r) => at.test(r.label))?.cells.flatMap((c) => (typeof c === 'object' && 'ask' in c ? [c] : []))[cell] : undefined;
      if (!f) throw new Error(`no ${at} in ${t.prompt}`);
      expect(String(diagnose(wrong, f)), `${t.prompt} ${at} ${wrong}`).toMatch(says);
    }
  });

  slips('unit/worth', 1, [/is worth/, 85 / 0.1, /costs to serve them/]);
  slips('unit/worth', 2, [/over cost/, 165 / 0.05 / 620, /what they pay/], [/earned back/, 620 / 165, /only \$124/]);
  slips('unit/worth', 3, [/could pay/, 84 / 0.025, /only what they cost/], [/could pay/, 3 * 700, /three times today/], [/could leave/, 84 / 700, /only what it costs to win one/]);
  slips('unit/order', 1, [/before ads/, 80 - 22, /Shipping/], [/break even/, 15_000 / 80, /Only what is left of an order/], [/break even/, 15_000 / 37, /what is left after them/]);
  slips('unit/order', 2, [/before ads/, 52 * 0.75, /off the price only/, 1], [/Card fee/, 2.25, /negative number/, 1]);
  slips('unit/order', 3, [/once more/, 6 / 30, /what a second order leaves/], [/once more/, 24 / 30, /how much of the ads/]);
  slips('unit/claim', 2, [/over cost/, 500 / 240, /sales team/, 1], [/Worth of a customer/, 30 / 0.05, /left after serving/, 1]);
  slips('unit/claim', 3, [/you paid for/, 18_000 / 100, /Add the sales team/], [/last cost/, 900 / 150, /average over all/]);
  slips('unit/market', 2, [/Left after/, 27.5 * 0.98, /everything buyers pay/], [/^Worth at/, 25.3 * 5, /on their revenue/], [/^Worth at/, 110 * 5, /belongs to the sellers/]);
  slips('unit/market', 3, [/after the change/, 190 * 0.2, /would be gone/], [/could leave/, 0.2 / 0.18 - 1, /how much more it keeps/]);
  slips('unit/retention', 1, [/in all/, 200 * 15_000, /have left and pay nothing/], [/^Net/, 15 / 12, /one customer who stayed/], [/^Gross/, 28 / 200, /was lost/]);
  slips('unit/retention', 2, [/^Gross/, 0.85, /counts heads/], [/^Net/, 0.82, /only what was lost/]);
  slips('captable/round', 1, [/investor owns/, 6 / 34, /divides by the \$34m/], [/You own/, 0.5 - 0.15, /in proportion/]);
  slips('captable/round', 2, [/^Price/, 37.5 / 8, /before the money/], [/investor/, 0.2 * 8, /makes new ones/], [/^Your shares/, 6.6 / 8, /before the round/], [/investor/, 7.5 / 30, /the new ones included/, 1]);
  slips('captable/options', 2, [/You make/, 95_000 * 15, /pay \$0\.20/]);
  slips('captable/pool', 2, [/^Investor/, 0.15 - 0.08, /gives up 8% of what it has/, 1], [/^Founders/, 0.85 * 0.92, /pay for all of the pool/], [/^Founders/, 0.85, /founders’ side as well/]);
  slips('captable/pool', 3, [/first offer/, 0.8 * 0.86, /pay for all of it/], [/^First offer, for/, 24 * 0.86, /value after the money/], [/^Second offer, for/, 18, /nobody owns yet/]);
  slips('captable/vest', 2, [/partner owns/, 3 / 6, /fewer in all/], [/partner owns/, 4 / 6, /before leaving/]);
  slips('safe/owns', 1, [/just before/, 0.6 / 4.6, /older kind/], [/^Founders/, 0.85 - 0.2, /shrinks too/]);
  slips('safe/owns', 2, [/^First/, 15 / 115, /second SAFE count too/, 1], [/^First/, 1.2 / 9.2, /Just divide/]);
  slips('safe/lower', 2, [/turns into shares/, 50.5 * 0.8, /cap/], [/better in any round/, 20 * 1.2, /Divide by 80%/]);
  slips('safe/stack', 2, [/^Founders/, 0.9 - 0.2, /Multiply/, 1], [/^New investor/, 6 / 24, /value after the money/]);
  slips('safe/stack', 3, [/^Founders/, 0.83 * 0.8, /new pool/, 1], [/^First/, 0.06 * 0.8, /new pool/, 1]);
  slips('safe/note', 2, [/^Owed/, 600_000 * 1.08, /18 months/], [/^Shares/, 672_000 / 4.8, /full price/], [/^Shares/, 600_000 / 3.84, /interest/]);
  slips('safe/note', 3, [/at the cap/, 1.25 * 0.8, /on top of the cap/], [/^Shares/, 460_000 / 2.4, /lower of the two/]);
  slips('terms/plain', 2, [/^You get/, 0.05 * 24e6, /what the investor leaves/]);
  slips('terms/twice', 2, [/^Investor/, 6 + 24, /once the \$6m is paid/, 1], [/^Investor/, 28.5, /has to choose/]);
  slips('terms/twice', 3, [/\$91m/, 9.1, /preference pays more/, 1], [/\$250m/, 10, /ordinary shares/, 1]);
  slips('terms/offers', 3, [/^First/, 0.8 * 192, /off the top/], [/^Second/, 0.75 * (192 - 12), /does not collect twice/], [/leave the same/, 18 / 0.05, /only 80%/]);
  slips('terms/down', 2, [/with the ratchet/, 11 / 17, /new investor/], [/with the ratchet/, 11 / 20, /free shares/]);
  slips('terms/down', 3, [/^The old price/, (5 * 1.5 + 6) / 5.5, /own shares next to the new ones/], [/^The old price/, 3.25, /middle of the two/]);
  slips('terms/first', 2, [/^Second/, 5.5, /in proportion/, 1], [/^First/, 6, /what the other one leaves/]);
  slips('runway/months', 2, [/without/, 3.5 / 0.45, /that comes in/], [/start raising/, 25 - 6, /empty bank account/]);
  slips('runway/cut', 2, [/in 5 months/, 2.24e6 - 5 * 140_000, /full amount/], [/in 5 months/, 16 - 5, /old speed/, 1]);
  slips('runway/multiple', 2, [/^Burn multiple$/, 6 / 6.5, /customers who left/]);
  slips('runway/growth', 2, [/^The month after/, 300_000, /larger number/], [/^Next/, 110_000, /gets smaller/, 1]);
  slips('runway/growth', 3, [/^The first month/, 10, /still below costs/], [/needs/, 10 * 90_000, /gets smaller/]);
  slips('vc/whole', 2, [/after both rounds/, 0.2 * 0.7, /on top of the first/], [/from the offer/, 0.2 * 15, /after both rounds/]);
  slips('vc/winners', 2, [/very well/, 215, /each of the 2/, 1], [/very well/, 450, /gave the money back/, 1]);
  slips('vc/price', 2, [/before the money/, 50, /after the money/]);
  slips('vc/price', 3, [/own today/, 0.2 * 1.4, /Divide by 60%/], [/before the money/, 10 / 0.2 - 10, /later rounds/]);
  slips('vc/fees', 2, [/part of the profit/, 0.2 * (100 - 40), /fees included/], [/Goes to the investors/, 90 - 10, /not taken off again/], [/Times/, 90 / 40, /paid in \$50m/]);
  slips('vc/alone', 2, [/pays you the same/, 10 * 1.5, /Divide what you want/]);
  it('vc/alone 2: takes the three rounds off one after the other', () => {
    for (const t of cases('vc/alone', 2)) if (t.kind === 'number') { const own = /You own all of/.test(t.prompt) ? 1 : pick(t.prompt, /You own ([\d.]+%)/)[0], [a, b, c] = pick(t.prompt, /which sell ([\d.]+%), ([\d.]+%) and ([\d.]+%)/); expect(String(diagnose(own * (1 - a - b - c), t.fields[1])), t.prompt).toMatch(/Multiply/); }
  });
});

// ------------------------------------------------------------------------------------------------ the sentences that say the answer

describe('the answer in words has the numbers of the blanks, each in its place', () => {
  /** The number that was printed, against a blank. Losses are named without their sign, and amounts in dollars may be written in millions. */
  const fits = (text: string, blank: number): boolean => { const got = amount(text), want = Math.abs(blank), ok = (x: number): boolean => Math.abs(x - want) <= Math.max(0.006 * want, 0.0006); return ok(got) || (/m$/.test(text) && ok(got * 1e6)); };
  /** `order` names the blank that belongs to each bracket of the pattern, counted down the page and across a table. */
  const words = (id: string, level: Level, where: 'answer' | 'say', re: RegExp, order: number[]): void => it(`${id} ${level}, ${where}`, () => {
    for (const t of cases(id, level, 60)) {
      const said = String(t.solution[where]), found = re.exec(said), blanks = asked(t);
      if (!found) throw new Error(`${re} does not fit "${said}"`);
      order.forEach((at, i) => expect(fits(found[i + 1], blanks[at]), `"${said}" has ${found[i + 1]}, and the page wants ${blanks[at]}`).toBe(true));
    }
  });
  const D = String.raw`(\$[\d,.]*\d(?:m(?![a-z]))?)`, P = String.raw`([\d.]+%)`, N = String.raw`([\d,.]*\d)`;
  const re = (text: string): RegExp => new RegExp(text.replace(/\bUSD\b/g, () => D).replace(/\bPCT\b/g, () => P).replace(/\bNUM/g, () => N));

  words('unit/worth', 1, 'answer', re('About USD'), [2]); words('unit/worth', 1, 'say', re('keep USD a month.* stays NUM months, so one is worth about USD'), [0, 1, 2]);
  words('unit/worth', 2, 'answer', re('is worth NUMx'), [1]); words('unit/worth', 2, 'say', re('one is worth USD\\. That is NUMx .* after NUM month'), [0, 1, 2]);
  words('unit/worth', 3, 'answer', re('at NUMx\\. .* up to USD for a customer, or lose up to PCT'), [0, 1, 2]); words('unit/worth', 3, 'say', re('which is NUMx .* pay up to USD, or let PCT leave'), [0, 1, 2]);
  words('unit/order', 1, 'answer', re('leaves USD, so it takes NUM orders'), [1, 2]); words('unit/order', 1, 'say', re('so USD is left\\. .* have to sell NUM '), [1, 2]);
  words('unit/order', 2, 'answer', re('^USD at full price\\. In the sale it (?:loses|leaves) USD'), [5, 6]); words('unit/order', 2, 'say', re('leaves USD\\. .*(?:loses|makes) USD on every order'), [5, 6]);
  words('unit/order', 3, 'answer', re('^PCT of them'), [2]); words('unit/order', 3, 'say', re('loses USD, .* the whole USD\\. If PCT of new'), [0, 1, 2]);
  words('unit/claim', 2, 'answer', re('^NUMx becomes NUMx'), [2, 3]); words('unit/claim', 2, 'say', re('turns USD into USD .* so NUMx becomes NUMx'), [0, 1, 2, 3]);
  words('unit/claim', 3, 'answer', re('becomes NUMx'), [3]); words('unit/claim', 3, 'say', re('a customer costs USD, and [\\d.]+x becomes NUMx'), [2, 3]);
  words('unit/market', 2, 'answer', re('is an? USD business\\. .* worth USD'), [0, 2]); words('unit/market', 2, 'say', re('its revenue is USD\\. .* leave USD\\. .* worth about USD'), [0, 1, 2]);
  words('unit/market', 3, 'answer', re('from USD to USD'), [0, 1]); words('unit/market', 3, 'say', re('Today it takes in USD\\. .* would take in USD, .* even if PCT leaves'), [0, 1, 2]);
  words('unit/retention', 1, 'answer', re('retention is PCT, and gross retention is PCT'), [2, 1]); words('unit/retention', 1, 'say', re('pay USD now, so net revenue retention is PCT\\. .*Gross retention is PCT'), [0, 2, 1]);
  words('unit/retention', 2, 'answer', re('Gross retention is PCT and net revenue retention PCT'), [0, 1]); words('unit/retention', 2, 'say', re('net revenue retention is PCT\\. .*Gross retention is PCT'), [1, 0]);

  words('captable/round', 1, 'answer', re('investor owns PCT, and your [\\d.]+% becomes PCT'), [1, 2]); words('captable/round', 1, 'say', re('own PCT: \\$[\\d.]+m of the USD .* becomes PCT'), [1, 0, 2]);
  words('captable/round', 2, 'answer', re('costs USD\\. You own PCT, your partner PCT and the investor PCT'), [0, 1, 2, 4]); words('captable/round', 2, 'say', re('costs USD\\. \\$[\\d.]+m buys NUM million new ones, and then there are NUM million\\. .* so I own PCT where .* investor owns PCT'), [0, 3, 5, 1, 4]);
  words('captable/options', 2, 'answer', re('^USD'), [2]); words('captable/options', 2, 'say', re('options are PCT of the company\\. .* brings USD, .* I make USD'), [0, 1, 2]);
  words('captable/pool', 2, 'answer', re('keep PCT if the pool is made first, and PCT if'), [2, 3]); words('captable/pool', 2, 'say', re('the full PCT, .* and keep PCT\\. Pool later, .* and we keep PCT\\.'), [0, 2, 3]);
  words('captable/pool', 3, 'say', re('pays USD for the shares we have, and the second USD\\. .*: PCT after the first and PCT after the second'), [2, 3, 0, 1]);
  words('captable/vest', 2, 'answer', re('keeps NUM million shares, which is PCT of the company\\. You own PCT'), [0, 1, 2]); words('captable/vest', 2, 'say', re('so NUM million shares are earned .* That is PCT of the company, and I own PCT'), [0, 1, 2]);

  words('safe/owns', 1, 'answer', re('^PCT before the new money and PCT after it\\. .* with PCT'), [0, 1, 2]); words('safe/owns', 1, 'say', re('or PCT\\. The next .* ends up with PCT and we have PCT'), [0, 1, 2]);
  words('safe/owns', 2, 'answer', re('keep PCT with post-money caps and PCT with pre-money'), [4, 5]); words('safe/owns', 2, 'say', re('divide: PCT and PCT, so we keep PCT\\. .* so we keep PCT'), [0, 2, 4, 5]);
  words('safe/lower', 2, 'answer', re('shares at USD, and the investor owns PCT'), [0, 1]); words('safe/lower', 2, 'say', re('turns into PCT of the company\\. .* a round at USD'), [1, 2]);
  words('safe/stack', 2, 'answer', re('from PCT to PCT'), [4, 5]); words('safe/stack', 2, 'say', re('into the round with PCT\\. .* end up with PCT'), [4, 5]);
  words('safe/stack', 3, 'answer', re('from PCT to PCT'), [6, 7]); words('safe/stack', 3, 'say', re('into the round with PCT\\. .* end up with PCT'), [6, 7]);
  words('safe/note', 2, 'answer', re('^NUM shares, for USD'), [2, 0]); words('safe/note', 2, 'say', re('I owe USD, .* shares at USD, .* makes NUM shares'), [0, 1, 2]);
  words('safe/note', 3, 'answer', re('^NUM shares'), [3]); words('safe/note', 3, 'say', re('I owe USD\\. The discount gives USD a share and the cap USD, .* gets NUM shares'), [0, 1, 2, 3]);

  words('terms/plain', 2, 'answer', re('gets USD, and you get USD'), [0, 1]); words('terms/plain', 2, 'say', re('take the USD, .* of those is USD\\. .*[Aa]bove USD'), [0, 1, 2]);
  words('terms/twice', 2, 'answer', re('gets USD in the first case and USD in the second'), [0, 1]); words('terms/twice', 2, 'say', re('and gets USD\\. .* of the rest, so USD\\. '), [0, 1]);
  words('terms/offers', 3, 'say', re('leaves us USD and the second USD\\. .* above USD\\.'), [0, 1, 2]);
  words('terms/down', 2, 'answer', re('^PCT, where it would have been PCT'), [1, 2]); words('terms/down', 2, 'say', re('that is NUM million shares, .* end up with PCT, where they would have had PCT'), [0, 1, 2]);
  words('terms/down', 3, 'answer', re('keep PCT with the weighted average and PCT with the ratchet'), [4, 5]); words('terms/down', 3, 'say', re('to USD, because .* We keep PCT\\. .* drops to USD, and we keep PCT'), [0, 4, 1, 5]);
  words('terms/first', 2, 'say', re('second round gets its USD back and the first round USD\\. Side by side they get USD and USD'), [0, 2, 1, 3]);

  words('runway/months', 2, 'answer', re('^NUM months? without the hires and NUM months? with them, .* in NUM month'), [0, 1, 2]); words('runway/months', 2, 'say', re('lasts NUM months?\\. .* down to NUM months?\\. .* start in NUM month'), [0, 1, 2]);
  words('runway/cut', 2, 'answer', re('now: NUM months?\\. Cut in \\d+ months?: NUM months?\\. Cut in \\d+ months?: NUM month'), [0, 2, 4]); words('runway/cut', 2, 'say', re('buys us NUM months?\\. .* buys only NUM month'), [0, 4]);
  words('runway/multiple', 2, 'answer', re('^NUMx\\. .* been NUMx'), [1, 2]); words('runway/multiple', 2, 'say', re('added USD of .* multiple is NUMx\\. .* would be NUMx'), [0, 1, 2]);
  words('runway/growth', 2, 'answer', re('^USD is left'), [4]); words('runway/growth', 2, 'say', re('so USD is left'), [4]);
  words('runway/growth', 3, 'answer', re('from month NUM on, and (?:has|it is) USD'), [0, 2]); words('runway/growth', 3, 'say', re('in month NUM\\. .* come to about USD'), [0, 1]);

  words('vc/whole', 2, 'answer', re('at about USD, and the offer brings it USD'), [1, 2]); words('vc/whole', 2, 'say', re('from [\\d.]+% to PCT, .* at about USD .* it gets USD'), [0, 1, 2]);
  words('vc/winners', 2, 'answer', re('^USD'), [4]); words('vc/winners', 2, 'say', re('wants USD back\\. .* bring USD, so .* to bring USD'), [5, 2, 4]);
  words('vc/price', 2, 'answer', re('^USD before'), [1]); words('vc/price', 2, 'say', re('which is PCT of .* after the money and USD before it'), [0, 1]);
  words('vc/price', 3, 'answer', re('^USD before'), [2]); words('vc/price', 3, 'say', re('which is PCT of .* so they need PCT today\\. .* and USD before it'), [0, 1, 2]);
  words('vc/fees', 2, 'answer', re('get NUMx their money in the first case and NUMx in the second'), [6, 7]); words('vc/fees', 2, 'say', re('so USD over ten years, .* which is USD\\. .* left with NUMx'), [0, 2, 6]);
  words('vc/alone', 2, 'answer', re('^About USD'), [2]); words('vc/alone', 2, 'say', re('get USD\\. .* I own PCT, .* for about USD'), [0, 1, 2]);

  it('two offers: the better one is named, with its own number first', () => {
    for (const t of cases('captable/pool', 3, 60)) { const m = re('^The (first|second) offer pays more for the shares they have: USD against USD\\. They keep PCT in the first and PCT in the second').exec(String(t.solution.answer)); if (!m) throw new Error(String(t.solution.answer)); const [ka, kb, a, b] = asked(t), first = m[1] === 'first'; expect(first, t.prompt).toBe(a > b); expect(fits(m[2], first ? a : b) && fits(m[3], first ? b : a) && fits(m[4], ka) && fits(m[5], kb), String(t.solution.answer)).toBe(true); }
    for (const t of cases('terms/offers', 3, 60)) { const m = re('^The (first|second) offer is better in this sale: USD against USD\\. They are even at USD').exec(String(t.solution.answer)); if (!m) throw new Error(String(t.solution.answer)); const [a, b, even] = asked(t), first = m[1] === 'first'; expect(first, t.prompt).toBe(a > b); expect(fits(m[2], first ? a : b) && fits(m[3], first ? b : a) && fits(m[4], even), String(t.solution.answer)).toBe(true); }
    for (const t of cases('safe/note', 3, 60)) { const m = re('^[\\d,]+ shares at USD, because the (cap|discount) gives').exec(String(t.solution.answer)); if (!m) throw new Error(String(t.solution.answer)); const [, off, cap] = asked(t); expect(m[2], t.prompt).toBe(cap < off ? 'cap' : 'discount'); expect(fits(m[1], Math.min(off, cap)), String(t.solution.answer)).toBe(true); }
  });
});

describe('below zero', () => {
  it('no answer is a negative number, unless the question says how to write one', () => {
    for (const d of [...unit, ...captable, ...safe, ...terms, ...runway, ...vc]) for (const level of d.levels) for (const t of cases(d.id.replace('founder.', ''), level, 150)) {
      const said = [t.prompt, ...(t.kind === 'number' ? t.fields.map((f) => f.label) : [])].join(' ');
      if (asked(t).some((x) => x < 0)) expect(said).toMatch(/negative|with a minus/);
      if (!/negative|with a minus/.test(said)) expect(`${t.solution.answer} ${t.solution.say}`, said).not.toMatch(/(?<![\w.])-\$?\d/);
    }
  });
});

everyDrill({ sums: 1500 });
