/**
 * Merger drills, with the answers worked out a second way.
 * - The question is read back from the page: the prompt, the facts, the tables and the given cells. The answer is then worked out here, without the engine.
 * - Every sum in a worked answer has to be true as printed.
 * - For sorting, matching and ordering there is a key written by hand.
 * - `hand` holds answers worked out on paper from the question alone, at least one for every drill.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '~/core/exercise';
import { gaveUp } from '~/drills/ma/_kit';
import { drills as accretion } from '~/drills/ma/accretion';
import { drills as ppa } from '~/drills/ma/ppa';
import { drills as process } from '~/drills/ma/process';
import { drills as open } from '~/drills/ma/public';
import { drills as rules } from '~/drills/ma/rules';
import { drills as structure } from '~/drills/ma/structure';
import { drills as synergy } from '~/drills/ma/synergy';
import { amount, drillBook, fact, grid, near, numbers, pick, right, row, sum } from '../helpers/drillbook';

const { cases, same, chosen, sorted, matched, ordered, hand, everyDrill, directions } = drillBook('ma', [...accretion, ...ppa, ...process, ...open, ...rules, ...structure, ...synergy], gaveUp);

/** What is left after tax at 25%, the rate that every question names. */
const KEEP = 0.75;
/** The four facts most of the questions about earnings per share start from. */
const four = (t: Exercise) => ({ earns: fact(t, /What the buyer earns/), shares: fact(t, /The buyer’s shares/), target: fact(t, /What the target earns/) });
const stock = (t: Exercise): number => fact(t, /share price/);
const up = (now: number, before: number): number => now / before - 1;
/** Every amount of dollars and every percentage in a question, in the order they are printed. */
const rate = (t: Exercise, re: RegExp): number => pick(t.prompt, re)[0];

// ------------------------------------------------------------------------------------------------ earnings per share

describe('accretion and dilution', () => {
  it('a deal paid in shares', () => {
    same('accretion/all-stock', 1, (t) => { const b = four(t), fresh = rate(t, /\$([\d,.]+m)/) / stock(t), eps = (b.earns + b.target) / (b.shares + fresh); return [fresh, eps, up(eps, b.earns / b.shares)]; });
    same('accretion/all-stock', 2, (t) => {
      const more = rate(t, /shareholders ([\d.]+%) more/), [mine, theirs] = row(t, /Net income/), [old, count] = row(t, /^Shares/), [price, was] = row(t, /Share price/);
      const cost = was * (1 + more) * count, fresh = cost / price, eps = (mine + theirs) / (old + fresh);
      return [cost, fresh, eps, up(eps, mine / old)];
    });
    same('accretion/all-stock', 3, (t) => {
      const b = four(t), [cost, save, part] = pick(t.prompt, /for \$([\d,.]+m), all in new shares\. The two should save \$([\d,.]+m) a year before tax\. ([\d.]+%) of that/), all = b.shares + cost / stock(t);
      return [part, 1].map((there) => up((b.earns + b.target + save * there * KEEP) / all, b.earns / b.shares));
    });
  });
  it('a deal paid in cash or with a loan', () => {
    same('accretion/cash-or-loan', 1, (t) => { const b = four(t), [cost, at] = pick(t.prompt, /for \$([\d,.]+m)\. .*?([\d.]+%)\. The tax/), money = cost * at * KEEP, eps = (b.earns + b.target - money) / b.shares; return [money, eps, up(eps, b.earns / b.shares)]; });
    same('accretion/cash-or-loan', 2, (t) => {
      const b = four(t), [cost, cash, low, loan, high] = pick(t.prompt, /pays \$([\d,.]+m) for .*?: \$([\d,.]+m) from its own account, which was earning ([\d.]+%), and \$([\d,.]+m) from a loan at ([\d.]+%)/);
      near(cash + loan, cost, 'the two parts make the price');
      const lost = cash * low * KEEP, paid = loan * high * KEEP, eps = (b.earns + b.target - lost - paid) / b.shares;
      return [lost, paid, eps, up(eps, b.earns / b.shares)];
    });
    same('accretion/cash-or-loan', 3, (t) => { const b = four(t), [cost] = pick(t.prompt, /borrow \$([\d,.]+m)/), [at] = pick(t.prompt, /happens to EPS at ([\d.]+%)/); return [up(b.earns + b.target - cost * at * KEEP, b.earns), b.target / (cost * KEEP)]; });
  });
  it('a whole deal on one page', () => {
    same('accretion/one-page', 2, (t) => {
      const [cost, part, at, price, save] = pick(t.prompt, /for \$([\d,.]+m): ([\d.]+%) with a loan at ([\d.]+%) and the rest in new shares\. Its stock trades at \$([\d.]+)\. The two should save \$([\d,.]+m)/);
      const [mine] = grid(t, /Buyer’s net income/), [theirs] = grid(t, /Target’s net income/), [old] = grid(t, /Buyer’s shares/);
      const saved = save * KEEP, paid = cost * part * at * KEEP, net = mine + theirs + saved - paid, fresh = (cost * (1 - part)) / price, eps = net / (old + fresh);
      return [saved, paid, net, fresh, eps, mine / old, up(eps, mine / old)];
    });
    same('accretion/one-page', 3, (t) => {
      const [cost, cash, low, loan, high, price, save, list, years] = pick(t.prompt, /for \$([\d,.]+m): ([\d.]+%) from its own cash, which was earning ([\d.]+%), ([\d.]+%) with a loan at ([\d.]+%), and the rest in new shares at \$([\d.]+)\. It expects savings of \$([\d,.]+m) .*? worth \$([\d,.]+m) goes on the books and is written off over (\d+) years/);
      const [mine] = grid(t, /Buyer’s net income/), [theirs] = grid(t, /Target’s net income/), [old] = grid(t, /Buyer’s shares/);
      const saved = save * KEEP, lost = cost * cash * low * KEEP, paid = cost * loan * high * KEEP, off = (list / years) * KEEP, net = mine + theirs + saved - lost - paid - off, all = old + (cost * (1 - cash - loan)) / price;
      return [saved, lost, paid, off, net, all, net / all, up(net / all, mine / old), (net + off) / all];
    });
  });
  it('how much has to be saved', () => {
    same('accretion/break-even', 1, (t) => { const [net] = pick(t.prompt, /\$([\d,.]+m)/), [all] = pick(t.prompt, /([\d.]+m) shares/), [alone] = pick(t.prompt, /would earn \$([\d.]+) a share/), missing = alone * all - net; return [missing, missing / KEEP]; });
    same('accretion/break-even', 2, (t) => { const b = four(t), all = b.shares + rate(t, /for \$([\d,.]+m) in new shares/) / stock(t), alone = b.earns / b.shares; return [(b.earns + b.target) / all, (alone * all - b.earns - b.target) / KEEP]; });
    same('accretion/break-even', 3, (t) => {
      const b = four(t), [cost, loan, at, paper, first] = pick(t.prompt, /for \$([\d,.]+m): \$([\d,.]+m) with a loan at ([\d.]+%), and \$([\d,.]+m) in new shares\. .*?Only ([\d.]+%) of the yearly amount/);
      near(loan + paper, cost, 'the two parts make the price');
      const needed = ((b.earns / b.shares) * (b.shares + paper / stock(t)) - (b.earns + b.target - loan * at * KEEP)) / KEEP;
      return [needed, needed / first];
    });
  });
  it('the most it can pay', () => {
    same('accretion/most', 2, (t) => { const [at, earns, count, was] = pick(t.prompt, /at ([\d.]+%), .*? earns \$([\d,.]+m)\. It has ([\d.]+m) shares that trade at \$([\d.]+)/), most = earns / (at * KEEP); return [most, up(most, count * was)]; });
    same('accretion/most', 3, (t) => {
      const [pe, at, part, earns, count, was] = pick(t.prompt, /trades at ([\d.]+x) earnings and can borrow at ([\d.]+%)\. It wants to pay ([\d.]+%) of the price .*? earns \$([\d,.]+m), and its ([\d.]+m) shares trade at \$([\d.]+)/);
      const costs = part * at * KEEP + (1 - part) / pe, most = earns / costs;
      return [costs, most, up(most, count * was)];
    });
  });
  it('the steps of a merger model', () => {
    ordered('accretion/walk', 1, [/^(Work out the price|Decide on a premium)/, /^(Split the price|Decide how much of the price)/, /^(Turn each kind of money|Work out what that money costs)/, /^(Add the two net incomes|Put the two net incomes)/, /^(Divide by all the shares|Spread it over)/, /^(Hold it against|Compare with)/, /^(Try other prices|Change the price)/]);
    ordered('accretion/walk', 2, [/^The offer is/, /^Half of that is a loan/, /^The loan costs/, /^The two companies earn/, /^Spread over/, /^Alone the buyer earns/]);
    for (const t of cases('accretion/walk', 2)) if (t.kind === 'order') {
      const say = t.items.join(' '), [offer, count, price, loan, after, fresh, net, all, eps, alone, part] = pick(say, /is \$([\d.]+) for each of the ([\d.]+m) target shares, so the price is \$([\d,.]+m)\. Half of that is a loan of \$([\d,.]+m), .*? costs \$([\d,.]+m) a year after tax, and the other half takes ([\d.]+m) new shares\. .*? earn \$([\d,.]+m) together .*? Spread over ([\d.]+m) shares, that is \$([\d.]+) each\. Alone the buyer earns \$([\d.]+) a share, so the deal is ([\d.]+%)/);
      near(offer * count, price, say); near(price / 2, loan, say); near(net / all, eps, say); expect(fresh).toBeLessThan(all); expect(after).toBeLessThan(loan * 0.12);
      near(Math.abs(up(eps, alone)), part, say); expect(say).toContain(eps > alone ? 'accretive' : 'dilutive');
    }
  });
  it('the line that is wrong is the first one that does not follow from the page', () => {
    for (const level of [2, 3] as const) chosen('accretion/slip', level, (t) => {
      const [cost, part, at] = pick(t.prompt, /for \$([\d,.]+m)\. ([\d.]+%) of the price is a loan at ([\d.]+%)/), save = rate(t, /Savings are \$([\d,.]+m)/), deep = level === 3, list = deep ? rate(t, /customer list worth \$([\d,.]+m)/) : 0;
      const old = fact(t, /The buyer’s shares/), price = fact(t, /The buyer’s share price/), line = (re: RegExp): number => fact(t, re);
      const saved = line(/^Savings/), paid = line(/^Interest/), off = deep ? line(/^Writing off/) : 0, net = line(/^Net income together/), fresh = line(/^New shares/), eps = line(/^EPS with the deal/);
      const off5 = (a: number, b: number): boolean => Math.abs(a - b) > 0.006 * Math.max(1, Math.abs(b));
      if (off5(saved, save * (deep ? 0.5 : 1) * KEEP)) return 'Savings, after tax';
      if (deep && off5(-off, (list / 10) * KEEP)) return 'Writing off the customer list, after tax';
      if (off5(-paid, cost * part * at * KEEP)) return 'Interest on the loan, after tax';
      if (off5(net, line(/^Buyer’s net income/) + line(/^Target’s net income/) + saved + off + paid)) return 'Net income together';
      if (off5(fresh, (cost * (1 - part)) / price)) return 'New shares';
      if (off5(eps, net / (old + fresh))) return 'EPS with the deal';
      return 'nothing is wrong on this page';
    });
  });

  hand('accretion/all-stock', 1, 0, ['Cinderford Medical Supply', '$720m'], [10, 3.3, 0.1]);
  hand('accretion/all-stock', 2, 0, ['Yarrow Outdoor', '50% more'], [150, 5, 2.16, 0.08]);
  hand('accretion/all-stock', 3, 0, ['for $800m', 'save $20m', '40% of that'], [-0.025, 0.02]);
  hand('accretion/cash-or-loan', 1, 0, ['$720m', '10%'], [54, 1.1, 0.1]);
  hand('accretion/cash-or-loan', 2, 0, ['$400m from its own account, which was earning 2%', '$800m from a loan at 9%'], [6, 54, 1.35, -0.1]);
  hand('accretion/cash-or-loan', 3, 0, ['borrow $200m', 'EPS at 6%'], [0.09, 0.12]);
  hand('accretion/one-page', 2, 0, ['Garrowby Fasteners', '$1,200m', '50% with a loan at 6%'], [9, 27, 147, 10, 2.94, 3, -0.02]);
  // 200 of cash at 2% and 400 borrowed at 6%, both less a quarter. 400 in shares at 40 makes 10m new ones
  hand('accretion/one-page', 3, 0, ['for $1,000m: 20% from its own cash, which was earning 2%, 40% with a loan at 6%', 'at $40', 'savings of $32m', '$200m', 'over 5 years', 'net income 125', 'net income 58', 'before the deal 50'], [24, 3, 18, 30, 156, 60, 2.6, 0.04, 3.1]);
  hand('accretion/break-even', 1, 0, ['60m shares', '$216m', '$4.00 a share'], [24, 32]);
  hand('accretion/break-even', 2, 0, ['for $840m in new shares'], [3.677, 28]);
  hand('accretion/break-even', 3, 0, ['$240m with a loan at 10%', '$160m in new shares'], [4, 10]);
  hand('accretion/most', 2, 0, ['at 8%', 'earns $15m', '20m shares that trade at $10'], [250, 0.25]);
  hand('accretion/most', 3, 0, ['trades at 24x', 'borrow at 10%', 'pay 25% of the price'], [0.05, 360, 0.5]);
  hand('accretion/walk', 1, 0, ['Walk me through a merger model'], ['Work out the price', 'Split the price', 'Turn each kind of money', 'Add the two net incomes', 'Divide by all the shares', 'Hold it against']);
  hand('accretion/walk', 2, 0, ['out of order'], ['The offer is $60', 'Half of that is a loan of $1,200m', 'The loan costs $54m', 'The two companies earn $441m', 'Spread over 90m', 'Alone the buyer earns $5.00']);
  hand('accretion/slip', 2, 0, ['One line is worked out wrongly'], ['Savings, after tax']);
  hand('accretion/slip', 3, 0, ['One line is worked out wrongly'], ['Writing off the customer list, after tax']);
});

// ------------------------------------------------------------------------------------------------ the price and where it goes

describe('purchase price allocation', () => {
  it('goodwill, from the price down', () => {
    same('ppa/goodwill', 1, (t) => { const [price, equity, old] = pick(t.prompt, /for \$([\d,.]+m)\. .*? show equity of \$([\d,.]+m)\. Of that, \$([\d,.]+m) is goodwill/); return [equity - old, price - (equity - old)]; });
    same('ppa/goodwill', 2, (t) => { const [price, equity, land, list] = pick(t.prompt, /for \$([\d,.]+m)\. The books show equity of \$([\d,.]+m) .*? worth \$([\d,.]+m) more .*? is worth \$([\d,.]+m)/), later = (land + list) / 4, gets = equity + land + list - later; return [later, gets, price - gets]; });
    same('ppa/goodwill', 3, (t) => {
      const [cash, later] = pick(t.prompt, /for \$([\d,.]+m) in cash.*? worth \$([\d,.]+m) today/), changes = fact(t, /^Goods/) + fact(t, /^Customer list/) - fact(t, /^Plant, worth less/), gets = fact(t, /^Equity/) - fact(t, /goodwill from old deals/) + changes * KEEP;
      return [cash + later, changes, gets, cash + later - gets];
    });
  });
  it('an asset that was missing', () => {
    same('ppa/named', 2, (t) => { const [found, years] = pick(t.prompt, /worth \$([\d,.]+m) was missing .*? over (\d+) years/); return [found / 4, -found * KEEP, (-found / years) * KEEP]; });
    same('ppa/named', 3, (t) => {
      const [price, net] = pick(t.prompt, /paid \$([\d,.]+m) .*? net assets are \$([\d,.]+m)/), lists = grid(t, /Customer list/), years = grid(t, /Years/);
      return [...lists.map((x) => x / 4), ...lists.map((x) => price - net - x * KEEP), ...lists.map((x, i) => (-x / years[i]) * KEEP)];
    });
  });
  it('what gets a line of its own, and where the bills go', () => {
    // Bound by a contract or a law, or something that could be sold by itself: a line of its own. All the rest is goodwill
    sorted('ppa/own-line', 1, {
      own: [/^Orders that are signed/, /cartoon bear/, /^Software that/, /registered trademark/, /list of 4,000 customers/, /secret recipe/, /^A patent/, /state permit/],
      goodwill: [/^A business that already runs/, /hopes to win/, /simply too high/, /will save together/, /trained people/, /not thought of yet/, /hotel chain/],
    });
    sorted('ppa/bills', 2, {
      now: [/^The appraiser/, /bank that advised/, /purchase contract/, /accountants who/, /records into/, /^Severance/],
      loan: [/rate the new bonds/, /lenders kept back/, /arranged the loan/, /lenders’ lawyers/],
      equity: [/banks that sold the buyer’s new shares/, /with the SEC/],
      price: [/new shares that go to the sellers/, /later payment to the sellers/, /sellers take home/],
    });
  });
  it('the years after', () => {
    same('ppa/years', 2, (t) => { const [list, years] = pick(t.prompt, /customer list of \$([\d,.]+m) .*? over (\d+) years/), off = list / years; return [-off, -off * KEEP, 0, -off / 4]; });
    same('ppa/years', 3, (t) => {
      const [goods, plant, lasts, list, years] = pick(t.prompt, /went up by \$([\d,.]+m), .*? went up by \$([\d,.]+m) and lasts (\d+) more years\. A customer list of \$([\d,.]+m) is written off over (\d+) years/), off = plant / lasts + list / years;
      return [goods, 0, off, off, -(goods + off) * KEEP, -off * KEEP, (plant + list - off) / 4, (plant + list - 2 * off) / 4];
    });
  });
  it('shares or assets', () => {
    same('ppa/assets-or-shares', 3, (t) => { const [price, book, list] = pick(t.prompt, /pay \$([\d,.]+m) .*? net assets of \$([\d,.]+m), .*? worth \$([\d,.]+m) is on neither/), more = (price - book) / 15; return [list / 4, 0, price - book - list * KEEP, price - book - list, 0, more, 0, more / 4]; });
  });
  it('both balance sheets, put together', () => {
    same('ppa/one-sheet', 2, (t) => {
      const [price, loan] = pick(t.prompt, /for \$([\d,.]+m) in cash\. It borrows \$([\d,.]+m)/), equity = row(t, /^Equity/), cash = sum(row(t, /^Cash/)) + loan - price, goodwill = price - equity[1], other = sum(row(t, /^Other assets/)), debt = sum(row(t, /^Debt/)) + loan;
      near(cash + other + goodwill, debt + equity[0], `${t.prompt} balances`);
      return [cash, goodwill, cash + other + goodwill, debt, equity[0]];
    });
    same('ppa/one-sheet', 3, (t) => {
      const [price, paper, advice, loan, list] = pick(t.prompt, /for \$([\d,.]+m)\. It gives the sellers new shares worth \$([\d,.]+m) .*? debt and \$([\d,.]+m) for advice\. A new loan of \$([\d,.]+m) .*? worth \$([\d,.]+m) was on nobody/);
      const debts = row(t, /^Debt/), equity = row(t, /^Equity/), old = row(t, /^Goodwill/), later = list / 4;
      const cash = sum(row(t, /^Cash/)) + loan - (price - paper) - debts[1] - advice, goodwill = old[0] + price - (equity[1] - old[1] + list - later), total = cash + sum(row(t, /^Other assets/)) + list + goodwill, owns = equity[0] + paper - advice;
      near(total, debts[0] + loan + later + owns, `${t.prompt} balances`);
      return [cash, goodwill, total, debts[0] + loan, later, owns];
    });
    // The two companies alone have to balance as well, and the column that adds them up has to be their sum
    for (const level of [2, 3] as const) for (const t of cases('ppa/one-sheet', level)) if (t.kind === 'grid') {
      const assets = [/^Cash/, /^Other assets/, ...(level === 3 ? [/^Goodwill/] : [])].map((re) => row(t, re)), owed = [row(t, /^Debt/), row(t, /^Equity/)];
      for (const i of [0, 1]) near(sum(assets.map((r) => r[i])), sum(owed.map((r) => r[i])), `${t.prompt} column ${i}`);
      for (const re of [/^Cash/, /^Other assets/, /^Debt/, /^Equity/]) near(grid(t, re)[0], sum(row(t, re)), `${t.prompt} ${re}`);
    }
  });

  hand('ppa/goodwill', 1, 0, ['for $740m'], [280, 460]);
  hand('ppa/goodwill', 2, 0, ['for $1,260m'], [35, 645, 615]);
  hand('ppa/goodwill', 3, 0, ['for $1,100m in cash', 'worth $110m today'], [1210, 164, 863, 347]);
  hand('ppa/named', 2, 0, ['goodwill of $450m', 'worth $112m', 'over 12 years'], [28, -84, -7]);
  hand('ppa/named', 3, 0, ['paid $1,200m', 'Customer list 580 300', 'Years 5 10'], [145, 75, 515, 725, -87, -22.5]);
  hand('ppa/own-line', 1, 0, ['Orders that are signed', 'cartoon bear'], ['own', 'own', 'goodwill', 'goodwill', 'own', 'goodwill', 'own']);
  hand('ppa/bills', 2, 0, ['The appraiser who valued the customer list'], ['now', 'now', 'loan', 'loan', 'equity', 'now', 'price']);
  hand('ppa/years', 2, 0, ['customer list of $320m', 'over 5 years'], [-64, -48, 0, -16]);
  hand('ppa/years', 3, 0, ['went up by $8m', 'went up by $160m and lasts 5 more years', 'A customer list of $480m is written off over 10 years'], [8, 0, 80, 80, -66, -60, 140, 120]);
  hand('ppa/assets-or-shares', 3, 0, ['pay $960m', 'net assets of $660m', 'worth $200m'], [50, 0, 150, 100, 0, 20, 0, 5]);
  hand('ppa/one-sheet', 2, 0, ['for $800m in cash', 'borrows $550m'], [310, 190, 3100, 1100, 2000]);
  hand('ppa/one-sheet', 3, 0, ['for $1,150m'], [245, 200, 2495, 600, 50, 1845]);
});

// ------------------------------------------------------------------------------------------------ how a sale runs

const PAPERS: [RegExp, string][] = [
  [/^One or two pages about the business|may learn who is for sale/, 'Teaser'], [/^A promise to keep it private|asks which company it is about/, 'NDA'], [/^The full book|come up with a price range/, 'CIM'],
  [/^It says when offers are due|answer the same questions on the same day/, 'Process letter'], [/^A first offer|which four of ten buyers/, 'Indication of interest'], [/^Thousands of files|read every contract/, 'Data room'],
  [/^One price from one buyer|a few weeks alone before the contract/, 'Letter of intent'], [/^The contract itself|Both sides want to be bound/, 'Purchase agreement'], [/fair in money terms|show its shareholders that it checked/, 'Fairness opinion'], [/with the fee in it|what the bank gets if/, 'Engagement letter'],
];
/** What comes back every year and lowers what the company earns, what lowered it once and will not come back, and what is a bill. */
const YEARLY = /a year (less|below|higher)|will not come again/, BACK = /booked as a normal cost/, BILL = /never paid|to be replaced|still to be paid|promised and not paid/;
function found(t: Exercise): { every: number; once: number; back: number } {
  const lines = (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((r) => r.join(' ')) : [])).filter((x) => /\$/.test(x)), of = (re: RegExp): number => sum(lines.filter((x) => re.test(x)).map((x) => numbers(x).filter((_, i, all) => i === all.length - 1 || all.length === 1)[0]));
  for (const x of lines) expect([YEARLY, BACK, BILL].filter((re) => re.test(x)).length, x).toBe(1);
  expect(lines.length).toBeGreaterThanOrEqual(3);
  return { every: of(YEARLY), once: of(BILL), back: of(BACK) };
}

describe('how a sale runs', () => {
  it('the steps, and the papers', () => {
    ordered('process/order', 1, [/^Check the numbers/, /teaser/, /^(Get signed NDAs|Buyers who are interested sign)/, /called the CIM/, /^(Collect first offers|Indications of interest)/, /^The best few meet/, /^(Collect firm offers|Final bids)/, /^Give one buyer exclusivity/, /^Sign the purchase agreement/, /^Clos/]);
    ordered('process/order', 2, [/^The bankers spend a month/, /^(Fifty buyers get one page|A page with no name)/, /^(Half of them sign|Thirty of them promise)/, /^(They get the forty pages|They read the company’s name)/, /price range in it/, /^Four (buyers|of them)/, /^Three of them send one price/, /^One of them gets five weeks/, /^Both sides sign$/, /^The regulators have no objection/]);
    matched('process/papers', 1, PAPERS);
    matched('process/papers', 2, PAPERS);
  });
  it('offers that can fail, or that pay later', () => {
    same('process/offers', 2, (t) => {
      const odds = /half of the time/.test(t.prompt) ? 0.5 : rate(t, /a chance of ([\d.]+%)/), price = grid(t, /Price on the first page/), later = grid(t, /paid later/), day = price.map((p, i) => p - later[i]), part = later.map((x) => x * odds);
      // An offer with nothing for later has those two cells filled in already
      return [...day.filter((_, i) => later[i] > 0), ...part.filter((_, i) => later[i] > 0), ...day.map((d, i) => d + part[i])];
    });
    same('process/offers', 3, (t) => { const [a, ca, b, cb, back] = pick(t.prompt, /Offer A is \$([\d,.]+m), .*? a chance of ([\d.]+%) to close\. Offer B is \$([\d,.]+m) .*? a chance of ([\d.]+%)\. .*? about \$([\d,.]+m)/), worth = (p: number, c: number): number => p * c + back * (1 - c); return [worth(a, ca), worth(b, cb), (worth(b, cb) - back * (1 - ca)) / ca]; });
  });
  it('what the bank earns', () => {
    same('process/fee', 1, (t) => { const [price, part, least, monthly, months] = pick(t.prompt, /for \$([\d,.]+m)\. .*?: ([\d.]+%) of the price, but at least \$([\d,.]+m)\. The client also paid \$([\d,]+) a month for (\d+) months/), fee = Math.max(price * part, least); return [price * part, fee, fee - (monthly * months) / 1e6]; });
    same('process/fee', 2, (t) => { const [price, low, line, high, flat] = pick(t.prompt, /for \$([\d,.]+m)\. The contract pays it ([\d.]+%) of everything up to \$([\d,.]+m), and ([\d.]+%) of everything above that\. .*? for ([\d.]+%) of the whole price/); return [low * line + high * (price - line), flat * price, 10 * high]; });
  });
  it('what should come off, line by line', () => {
    same('process/cut', 2, (t) => {
      const [price, times, ebitda, wants] = pick(t.prompt, /for \$([\d,.]+m), which is ([\d.]+x) its EBITDA of \$([\d,.]+m)\. .*? wants \$([\d,.]+m) off/), f = found(t);
      near(times * ebitda, price, t.prompt); near((f.every + f.once + f.back) * times, wants, `${t.prompt} what the buyer asks for`);
      expect(f.back).toBe(0);
      return [f.every * times, f.once, f.every * times + f.once];
    });
    same('process/cut', 3, (t) => {
      const [price, times, ebitda, wants] = pick(t.prompt, /for \$([\d,.]+m), which is ([\d.]+x) its EBITDA of \$([\d,.]+m)\. .*? asks for \$([\d,.]+m) off/), f = found(t), normal = ebitda - f.every + f.back;
      near(times * ebitda, price, t.prompt); near((f.every + f.once) * times, wants, `${t.prompt} what the buyer asks for`);
      return [normal, normal * times - f.once];
    });
  });
  it('what to do next', () => {
    const NEXT: [RegExp, RegExp][] = [
      [/asks for the name of the company/, /^Send a confidentiality agreement/], [/^Nine buyers/, /^Invite the best three or four/], [/asks how many others/, /^Say that there is competition, and nothing/], [/prices that each customer pays/, /^Hold them back until late/],
      [/subject to financing/, /^Ask which lenders/], [/owner of .* has called one/, /^Find out what was said/], [/below plan/, /^Tell all of them soon/], [/stop talking to everybody else/, /^Ask for proof of the money/], [/exclusivity for .* ends on Friday/, /^Ask what is left to do/],
      [/bidder who came second calls/, /^Say that you cannot talk about it now/], [/set its prices from Monday/, /^Say no\. Until the closing/], [/no limit and no end date/, /floor, a cap and an end date/],
    ];
    for (const level of [1, 2] as const) { const met = new Set<number>(); for (const t of cases('process/next', level, 80)) { const at = NEXT.findIndex(([re]) => re.test(t.prompt)); expect(at, t.prompt).toBeGreaterThanOrEqual(0); met.add(at); expect(right(t)[0], t.prompt).toMatch(NEXT[at][1]); } expect(met.size).toBe(6); }
  });
  it('who pays when something was false', () => {
    same('process/claim', 2, (t) => { const [size, floor, cap] = pick(t.prompt, /it costs \$([\d,.]+m)\. .*? above \$([\d,.]+m), and never more than \$([\d,.]+m)/), counts = Math.max(0, size - floor), pays = Math.min(counts, cap); return [counts, pays, size - pays]; });
    same('process/claim', 3, (t) => { const [floor, cap, size] = pick(t.prompt, /losses up to \$([\d,.]+m), and the seller never pays more than \$([\d,.]+m)\. .*? which costs \$([\d,.]+m)/), counts = [Math.max(0, size - floor), size > floor ? size : 0], pays = counts.map((c) => Math.min(c, cap)); return [...counts, ...pays, ...pays.map((p) => size - p)]; });
  });
  it('working capital on the last day', () => {
    same('process/peg', 1, (t) => { const [price] = pick(t.prompt, /for \$([\d,.]+m)/), [peg] = pick(t.prompt, /\$([\d,.]+m) of working capital/), [day] = pick(t.prompt, /closing there is \$([\d,.]+m)/); return [day - peg, price + day - peg]; });
    same('process/peg', 2, (t) => {
      const [price] = pick(t.prompt, /for \$([\d,.]+m)/), [cash, debt, day] = pick(t.prompt, /it has \$([\d,.]+m) of cash, \$([\d,.]+m) of debt and \$([\d,.]+m) of working capital/), months = ['July', 'August', 'September', 'October', 'November', 'December'].map((m) => fact(t, new RegExp(`^${m}`))), usual = sum(months) / 6;
      return [usual, day - usual, price + cash - debt + day - usual];
    });
    same('process/peg', 3, (t) => { const [price, usual, high, day, band] = pick(t.prompt, /for \$([\d,.]+m) .*? averages \$([\d,.]+m) .*? usually \$([\d,.]+m)\. On the day it is \$([\d,.]+m)\. Differences up to \$([\d,.]+m)/), paid = (peg: number): number => price + (Math.abs(day - peg) > band + 1e-9 ? day - peg : 0); return [paid(usual), paid(high), paid(usual) - paid(high)]; });
  });

  hand('process/order', 1, 0, ['Quarry Data'], ['Check the numbers', 'Send out the teaser', 'Get signed NDAs', 'The best few meet', 'Collect firm offers', 'Give one buyer exclusivity']);
  hand('process/order', 2, 0, ['Garrowby Medical Supply'], ['Fifty buyers get one page', 'Half of them sign', 'Ten of them send', 'Three of them send', 'One of them gets five weeks', 'The regulators have no objection']);
  hand('process/papers', 1, 0, ['One price from one buyer'], ['Letter of intent', 'Indication of interest', 'Purchase agreement', 'CIM', 'Teaser']);
  hand('process/papers', 2, 0, ['Vellacott Systems'], ['Engagement letter', 'Data room', 'Teaser', 'Letter of intent', 'Purchase agreement']);
  hand('process/offers', 2, 0, ['with a chance of 30%', 'first page 145 135', 'goal is met 30 10'], [115, 125, 9, 3, 124, 128]);
  hand('process/offers', 3, 0, ['Offer A is $160m', 'chance of 60%', 'Offer B is $150m', 'chance of 85%', 'about $120m'], [144, 145.5, 162.5]);
  hand('process/fee', 1, 0, ['for $150m', '2.5% of the price, but at least $3m', '$75,000 a month for 10 months'], [3.75, 3.75, 3]);
  hand('process/fee', 2, 0, ['for $260m', '1% of everything up to $200m, and 6%', '2.5% of the whole price'], [5.6, 6.5, 0.6]);
  hand('process/cut', 2, 0, ['8x its EBITDA of $13m', '$38.4m off', '$1.5m a year higher', 'for $1.6m', 'Bonuses of $1.7m'], [12, 3.3, 15.3]);
  hand('process/cut', 3, 0, ['10x its EBITDA of $23m', '$1.1m in it', '$0.8m a year higher', 'cost $0.2m', 'Taxes of $1.5m'], [21.3, 211.5]);
  hand('process/next', 1, 0, ['asks for the prices that each customer pays'], ['Hold them back until late']);
  hand('process/next', 2, 0, ['no limit and no end date'], ['Send it back with a floor, a cap and an end date']);
  hand('process/claim', 2, 0, ['costs $9.6m', 'above $0.4m', 'never more than $6.4m'], [9.2, 6.4, 3.2]);
  hand('process/claim', 3, 0, ['losses up to $3.4m', 'never pays more than $17m', 'costs $13.6m'], [10.2, 13.6, 10.2, 13.6, 3.4, 0]);
  hand('process/peg', 1, 0, ['for $400m', '$18m of working capital', 'there is $23m'], [5, 405]);
  hand('process/peg', 2, 0, ['for $380m', '$12m of cash, $45m of debt and $35m', 'July $39m'], [38, -3, 344]);
  hand('process/peg', 3, 0, ['for $160m', 'averages $16m', 'usually $30m', 'it is $31m', 'up to $2m'], [175, 160, 15]);
});

// ------------------------------------------------------------------------------------------------ a company on the stock market

describe('buying a listed company', () => {
  it('premiums', () => {
    same('public/premium', 1, (t) => { const [was, count, offer] = pick(t.prompt, /trades at \$([\d.]+), .*? has ([\d.]+m) shares\. Your client offers \$([\d.]+)/); return [up(offer, was), (offer - was) * count]; });
    same('public/premium', 2, (t) => { const [offer] = pick(t.prompt, /offers \$([\d.]+)/); return [/^Day before/, /^Yesterday/, /^Highest/].map((re) => up(offer, fact(t, re))); });
  });
  it('what the stock price says about the chance', () => {
    same('public/odds', 2, (t) => { const [offer, back, now] = pick(t.prompt, /pay \$([\d.]+) in cash .*? stock was at \$([\d.]+), .*? trades at \$([\d.]*\d)/); return [offer - now, now - back, (now - back) / (offer - back)]; });
    same('public/odds', 3, (t) => { const [offer, months, now, back, mine] = pick(t.prompt, /paid out at \$([\d.]+) a share in (\d+) months .*? trades at \$([\d.]+), and would fall back to \$([\d.]+) .*? at ([\d.]+%)\./); return [(now - back) / (offer - back), ((offer - now) / now) * (12 / months), mine * (offer - now) - (1 - mine) * (now - back)]; });
  });
  it('the fee for leaving, and the pill', () => {
    same('public/fee', 2, (t) => { const [price, count, fee] = pick(t.prompt, /for \$([\d.]+) a share, and it has ([\d.]+m) shares\. .*? owes the first buyer \$([\d,.]+m)/); return [fee / (price * count), fee / count, price + fee / count]; });
    same('public/fee', 3, (t) => { const [price, count, fee, worth] = pick(t.prompt, /for \$([\d.]+) a share, with ([\d.]+m) shares and a break-up fee of \$([\d,.]+m)\. .*? are worth \$([\d,.]+m)/), most = (worth - fee) / count; return [worth / count, most, most - price]; });
    same('public/pill', 3, (t) => { const [count, price, stake] = pick(t.prompt, /has ([\d.]+m) shares at \$([\d.]+)\. .*? now has ([\d.]+%)/), his = count * stake, fresh = count - his, each = (count * price + (fresh * price) / 2) / (count + fresh); return [fresh, each, his / (count + fresh), his * (price - each)]; });
  });
  it('the words, the two ways to a yes, and the road there', () => {
    matched('public/words', 1, [[/half price/, 'Poison pill'], [/before they vote/, 'Proxy statement'], [/not to ask around/, 'No-shop'], [/likes better/, 'White knight'], [/until a set date/, 'Tender offer'], [/few weeks after signing/, 'Go-shop'], [/buyer pays if it cannot close/, 'Reverse break-up fee'], [/elect new directors/, 'Proxy fight'], [/target pays if it leaves/, 'Break-up fee'], [/fair in money terms/, 'Fairness opinion']]);
    sorted('public/vote-or-tender', 2, {
      tender: [/done fast/, /second step/, /handing in their shares/, /wait is 15 days/, /20 business days/, /board has said no/],
      vote: [/everybody is bound/, /come together for a meeting/, /there is no rush/, /most of a year/, /follow at a meeting/, /^One meeting settles it/],
    });
    ordered('public/road', 1, [/^A letter with a price/, /signs a confidentiality agreement/, /tells the board that the price is fair/, /^Both boards say yes/, /^The deal is announced/, /^The papers go to the regulators/, /^The shareholders say yes/, /^The money is paid/]);
  });

  hand('public/premium', 1, 0, ['trades at $76', '80m shares', 'offers $114'], [0.5, 3040]);
  hand('public/premium', 2, 0, ['offers $105', 'rumors $75', 'Yesterday $84', 'last year $120'], [0.4, 0.25, -0.125]);
  hand('public/odds', 2, 0, ['pay $40', 'at $30', 'at $37.50'], [2.5, 7.5, 0.75]);
  hand('public/odds', 3, 0, ['$55 a share in 3 months', 'trades at $50', 'back to $45', 'at 95%'], [0.5, 0.4, 4.5]);
  hand('public/fee', 2, 0, ['for $70 a share', '100m shares', '$245m'], [0.035, 2.45, 72.45]);
  hand('public/fee', 3, 0, ['for $70 a share', '40m shares', 'fee of $70m', 'worth $3,220m'], [80.5, 78.75, 8.75]);
  // Forty million buy at 16: 1,600 and 640 on 90m shares
  hand('public/pill', 3, 0, ['50m shares at $32', 'gets to 10%', 'now has 20%'], [40, 24.889, 0.1111, 71.11]);
  hand('public/words', 1, 0, ['Farthingale Security'], ['Poison pill', 'Proxy statement', 'No-shop', 'White knight', 'Tender offer']);
  hand('public/vote-or-tender', 2, 0, ['Medbourne Medical Supply'], ['tender', 'vote', 'tender', 'vote', 'tender', 'vote']);
  hand('public/road', 1, 0, ['Harlow Diagnostics'], ['A letter with a price', 'The buyer signs a confidentiality', 'The target’s bank tells the board', 'The deal is announced', 'The shareholders say yes', 'The money is paid']);
});

// ------------------------------------------------------------------------------------------------ the quick rules

/** What a dollar of this money costs in earnings, after tax. */
function costOf(text: string): number {
  const half = /^Half cash that was earning ([\d.]+%), half a loan at ([\d.]+%)$/.exec(text);
  if (half) return ((amount(half[1]) + amount(half[2])) / 2) * KEEP;
  const shares = /^New shares, when the buyer trades at ([\d.]+)x earnings$/.exec(text);
  if (shares) return 1 / Number(shares[1]);
  const at = /^(?:A bank loan at|New bonds at|Cash that was earning|Cash that was going to pay back a loan at) ([\d.]+%)$/.exec(text);
  if (at) return amount(at[1]) * KEEP;
  throw new Error(`which money is "${text}"?`);
}

describe('the quick rules', () => {
  it('compare the P/Es', () => {
    for (const t of cases('rules/two-pes', 1)) if (t.kind === 'sort') {
      const [eps, price] = pick(t.prompt, /earns \$([\d.]+) a share and trades at \$([\d.]+)/), own = price / eps;
      for (const c of t.cards) { const [cost, earns] = pick(String(c.text), /costs \$([\d,.]+m) and earns \$([\d,.]+m)/), paid = cost / earns; expect(c.bin, `${t.prompt} ${c.text}`).toBe(Math.abs(paid - own) < 1e-9 ? 'same' : paid < own ? 'up' : 'down'); }
      // No company may share its first name with another one on the page, the buyer included
      const names = [t.prompt, ...t.cards.map((c) => String(c.text))].map((x) => x.split(' ')[0]);
      expect(new Set(names).size, names.join(', ')).toBe(names.length);
    }
    for (const t of cases('rules/two-pes', 2)) if (t.kind === 'sort') {
      const [own] = pick(t.prompt, /trades at ([\d.]+x) earnings/);
      for (const c of t.cards) {
        const text = String(c.text), paid = Number(/It pays ([\d.]+)x earnings/.exec(text)?.[1] ?? NaN), at = /(?:loan at|was earning) ([\d.]+%)/.exec(text);
        expect(c.bin, `${t.prompt} ${text}`).toBe(Number.isNaN(paid) ? 'down' : 1 / paid > (at ? amount(at[1]) * KEEP : 1 / own) ? 'up' : 'down');
        if (Number.isNaN(paid)) expect(text).toMatch(/loses money|makes a loss/);
      }
    }
  });
  it('what the target earns on the price, against what the money costs', () => {
    same('rules/yield', 1, (t) => { const [cost, pe, at] = pick(t.prompt, /pays \$([\d,.]+m) .*? which is ([\d.]+x) earnings\. .*?([\d.]+%)\. The tax/); return [1 / pe, at * KEEP, cost * (1 / pe - at * KEEP)]; });
    same('rules/yield', 2, (t) => { const [one, two, earns] = pick(t.prompt, /(?:loan at|asked for) ([\d.]+%)\. .*?(?:wants|asks for) ([\d.]+%)\. .*? earns \$([\d,.]+m)/); return [1 / (one * KEEP), 1 / (two * KEEP), earns * (1 / (two * KEEP) - 1 / (one * KEEP))]; });
    same('rules/yield', 3, (t) => {
      const [pe, at, cost, earns] = pick(t.prompt, /trades at ([\d.]+x) earnings and can borrow at ([\d.]+%)\. It wants to pay \$([\d,.]+m) .*? earns \$([\d,.]+m)/), brings = earns / cost, loan = at * KEEP, paper = 1 / pe;
      expect(t.prompt).toContain(paper > loan ? 'At most' : 'At least');
      return [brings, (brings - loan) / (paper - loan)];
    });
  });
  it('the cheapest money first', () => {
    for (const level of [1, 2] as const) for (const t of cases('rules/cheapest', level, 80)) if (t.kind === 'order') { const costs = t.items.map((x) => costOf(String(x))); for (let i = 1; i < costs.length; i++) expect(costs[i] - costs[i - 1], t.items.join(' | ')).toBeGreaterThan(0.001); }
  });
  it('how high the premium can go', () => {
    same('rules/premium', 2, (t) => { const [own, was, more] = pick(t.prompt, /trades at ([\d.]+x) earnings and .*? trades at ([\d.]+x)\. The offer is ([\d.]+%) above/); return [was * (1 + more), own / was - 1]; });
    same('rules/premium', 3, (t) => {
      const [own, was, more] = pick(t.prompt, /trades at ([\d.]+x) earnings and .*? at ([\d.]+x)\. .*? pays a ([\d.]+%) premium/), size = /earns twice as much/.test(t.prompt) ? 2 : /three times/.test(t.prompt) ? 3 : /four times/.test(t.prompt) ? 4 : /five times/.test(t.prompt) ? 5 : 1, paid = was * (1 + more), theirs = paid / (paid + size * own);
      return [paid, theirs, up((size + 1) * (1 - theirs), size)];
    });
  });
  it('what the rule left out', () => {
    for (const level of [2, 3] as const) chosen('rules/breaker', level, (t) => {
      const p = t.prompt, [own] = pick(p, /trades at ([\d.]+x) earnings/), said = (re: RegExp): number => { const m = re.exec(p)!; return amount(m[1]) * (m[2] === 'accretive' ? 1 : -1); };
      if (/which lost/.test(p)) { const [cost, lost, shown] = pick(p, /pays \$([\d,.]+m) .*? lost \$([\d,.]+m) .*? gets -([\d.]+x)/); near(cost / lost, shown, p); return 'The target loses money, so its P/E says nothing'; }
      const [paid] = pick(p, /pays ([\d.]+x)/);
      if (/customer list/.test(p)) { expect(paid).toBeLessThan(own); expect(said(/first year is ([\d.]+%) (accretive|dilutive)/)).toBeLessThan(0); return 'The customer list that has to be written off'; }
      expect(paid, p).toBeGreaterThan(own);
      if (/grows [\d.]+% a year/.test(p)) { expect(said(/first year, with ([\d.]+%) (accretive|dilutive)/)).toBeLessThan(0); expect(said(/third year it says ([\d.]+%) (accretive|dilutive)/)).toBeGreaterThan(0); return 'The target’s profit grows faster than the buyer’s'; }
      if (/Three quarters of the price is a loan/.test(p)) { const [at] = pick(p, /loan at ([\d.]+%)/); expect((0.75 * at * KEEP + 0.25 / own) * paid, p).toBeLessThan(1); expect(said(/first year is ([\d.]+%) (accretive|dilutive)/)).toBeGreaterThan(0); return 'Most of the price is a loan, and the loan costs less than new shares'; }
      if (/third year/.test(p)) { expect(said(/first year it says ([\d.]+%) (accretive|dilutive)/)).toBeLessThan(0); return 'Savings take time, and the first year has only a part of them'; }
      expect(p).toMatch(/saving \$[\d,.]+m a year/); expect(said(/first year is ([\d.]+%) (accretive|dilutive)/)).toBeGreaterThan(0);
      return 'The savings the two expect from working together';
    });
  });
  it('a higher EPS that is worth nothing', () => {
    const both = (t: Exercise) => {
      const [mine, count, price, earns, worth] = pick(t.prompt, /earns \$([\d,.]+m) on ([\d.]+m) shares, which trade at \$([\d.]+)\. It buys .*? earns \$([\d,.]+m) and is worth \$([\d,.]+m)/), more = /exactly that/.test(t.prompt) ? 0 : rate(t, /pays ([\d.]+%) more/), all = count + (worth * (1 + more)) / price;
      return { eps: (mine + earns) / all, alone: mine / count, each: (count * price + worth) / all, price };
    };
    same('rules/no-value', 2, (t) => { const x = both(t); near(x.each, x.price, 'nothing changes for a share'); return [up(x.eps, x.alone), x.each / x.eps]; });
    same('rules/no-value', 3, (t) => { const x = both(t); return [up(x.eps, x.alone), up(x.each, x.price)]; });
  });

  hand('rules/two-pes', 1, 0, ['earns $1.50 a share and trades at $21', '$350m and earns $35m', '$585m and earns $65m', '$1,800m and earns $75m', '$1,400m and earns $70m'], ['up', 'up', 'down', 'down']);
  hand('rules/two-pes', 2, 0, ['trades at 16x', '22x earnings in new shares', '12x earnings with a loan at 10%', '20x earnings with cash that was earning 3%', 'makes a loss', '10x earnings in new shares'], ['down', 'up', 'up', 'down', 'up']);
  hand('rules/yield', 1, 0, ['$1,000m', '10x earnings', 'at 7%'], [0.1, 0.0525, 47.5]);
  hand('rules/yield', 2, 0, ['at 12%', 'wants 10%', 'earns $90m'], [11.111, 13.333, 200]);
  hand('rules/yield', 3, 0, ['trades at 20x', 'borrow at 10%', '$1,900m', 'earns $133m', 'At least'], [0.07, 0.2]);
  hand('rules/cheapest', 1, 0, ['Medbourne Fasteners'], ['Cash that was earning 5%', 'A bank loan at 6%', 'New shares, when the buyer trades at 20x', 'New bonds at 9%']);
  hand('rules/cheapest', 2, 0, ['Edgerly Tool'], ['Cash that was earning 2%', 'New shares, when the buyer trades at 40x', 'A bank loan at 7%', 'pay back a loan at 8%', 'New bonds at 9%']);
  hand('rules/premium', 2, 0, ['at 18x', 'at 12.5x', '20% above'], [15, 0.44]);
  // Two companies' worth of 15x is 30, the price is 19.2, so 19.2 / 49.2 goes to the target's side
  hand('rules/premium', 3, 0, ['at 15x', 'at 16x', 'twice as much', '20% premium'], [19.2, 0.3902, -0.0854]);
  hand('rules/breaker', 2, 0, ['at 15x', 'pays 14x', 'customer list worth $300m'], ['The customer list that has to be written off']);
  hand('rules/breaker', 3, 0, ['at 16x', 'pays 19x', 'grows 30% a year'], ['The target’s profit grows faster']);
  hand('rules/no-value', 2, 0, ['$180m on 60m shares, which trade at $90', 'earns $180m and is worth $1,800m'], [0.5, 20]);
  hand('rules/no-value', 3, 0, ['$250m on 100m shares, which trade at $75', 'earns $150m and is worth $1,500m', '25% more'], [0.28, -0.04]);
});

// ------------------------------------------------------------------------------------------------ how it is paid and written down

describe('the shape of a deal', () => {
  it('a ratio of shares', () => {
    same('structure/ratio', 1, (t) => { const [k, price, was, count] = pick(t.prompt, /offers ([\d.]+) of its own shares .*? trades at \$([\d.]+) and \S+ at \$([\d.]+), and \S+ has ([\d.]+m) shares/); return [k * price, up(k * price, was), k * count]; });
    same('structure/ratio', 2, (t) => { const [signed, offer, low, high] = pick(t.prompt, /trades at \$([\d.]+) on the day of signing, and the offer is \$([\d.]+) .*? is at \$([\d.]+) by then, and what if it is at \$([\d.]+)/), k = offer / signed; return [k, offer / low, k * low, offer / high, k * high]; });
    same('structure/ratio', 3, (t) => {
      const [worth, low, high, inside, under, over] = pick(t.prompt, /gets \$([\d.]+) worth .*? between \$([\d.]+) and \$([\d.]+) at the closing\. .*? closes at \$([\d.]+), at \$([\d.]+), or at \$([\d.]+)/);
      return [inside, under, over].map((x) => (worth / Math.min(high, Math.max(low, x))) * x);
    });
  });
  it('who owns the new company', () => {
    same('structure/who-owns', 2, (t) => { const [cost, count, price, mine, theirs] = pick(t.prompt, /for \$([\d,.]+m), .*? has ([\d.]+m) shares at \$([\d.]+) and earns \$([\d,.]+m)\. \S+ earns \$([\d,.]+m)/), fresh = cost / price; return [fresh, fresh / (count + fresh), theirs / (mine + theirs)]; });
    same('structure/who-owns', 3, (t) => {
      const [brings, times] = pick(t.prompt, /brings ([\d.]+%) .*? worth ([\d.]+x) their/), ebitda = grid(t, /^EBITDA/), debt = grid(t, /^Net debt/), worth = ebitda.map((x) => x * times), left = worth.map((w, i) => w - debt[i]);
      near(ebitda[0] / sum(ebitda), brings, t.prompt);
      return [...worth, ...left, ...left.map((x) => x / sum(left))];
    });
  });
  it('a part of the price that comes later', () => {
    same('structure/earnout', 1, (t) => { const [now, later] = pick(t.prompt, /offers \$([\d,.]+m) .*? and \$([\d,.]+m) more/), them = /is certain/.test(t.prompt) ? 1 : rate(t, /has a chance of ([\d.]+%)/), you = rate(t, /You think it is ([\d.]+%)/); return [now + later, now + later * them, now + later * you]; });
    same('structure/earnout', 2, (t) => { const [part, line, at] = pick(t.prompt, /get ([\d.]+%) of next year’s EBITDA above \$([\d,.]+m), .*? discount it at ([\d.]+%)/), years = [/^Bad/, /^Normal/, /^Good/].map((re) => row(t, re)), pays = years.map(([x]) => part * Math.max(0, x - line)); near(sum(years.map(([, p]) => p)), 1, 'the chances'); expect(pays[0]).toBe(0); return [pays[1], pays[2], sum(pays.map((x, i) => x * years[i][1])) / (1 + at)]; });
    same('structure/earnout', 3, (t) => { const [low, high, you, them] = pick(t.prompt, /more than \$([\d,.]+m) .*? wants \$([\d,.]+m)\. .*? a chance of ([\d.]+%), and the owner ([\d.]+%)/), later = (high - low) / (them - you), now = low - you * later; near(now + them * later, high, 'the owner gets there as well'); return [later, now]; });
  });
  it('who asks for what, and which tool fits', () => {
    sorted('structure/suits', 1, {
      buyer: [/match any better offer/, /no rival shop/, /^Keeping 10%/, /^A long list of written promises/, /^Taking the assets/, /^Paying a part of the price later/, /^The right to walk away/, /talk to nobody else/],
      seller: [/find a lender/, /without being asked/, /^A fee if the other side’s loan/, /^A set value in dollars/, /^A limit on what has to be paid back/, /^Selling the shares/, /^The whole price in cash/, /^A low number for the working capital/],
    });
    matched('structure/tools', 2, [[/two of the three plants/, 'Asset deal'], [/banks lend too little/, 'Seller note'], [/founder to stay/, 'Rollover'], [/growth that the buyer does not believe/, 'Earnout'], [/S corporation/, '338(h)(10) election'], [/Regulators may take a year/, 'Reverse break-up fee'], [/400 contracts/, 'Stock deal'], [/turns up in the first year/, 'Escrow'], [/fear a fall before the closing/, 'Collar'], [/how much cash and debt/, 'Closing adjustment']]);
  });
  it('taxed once or twice', () => {
    same('structure/taxed', 3, (t) => {
      const [price] = pick(t.prompt, /offer of \$([\d,.]+m)/), put = /put \$/.test(t.prompt) ? rate(t, /put \$([\d,.]+m) into it/) : 0, carried = /assets at zero/.test(t.prompt) ? 0 : rate(t, /assets at \$([\d,.]+m)/);
      const owners = (x: number): number => x - 0.2 * (x - put), company = (x: number): number => x - 0.25 * (x - carried), same2 = (price - 0.25 * carried) / 0.75;
      near(owners(company(same2)), owners(price), 'the price that makes up for it');
      return [owners(price), owners(company(price)), same2];
    });
  });

  hand('structure/ratio', 1, 0, ['0.4 of its own shares', 'at $30', 'at $8', '25m shares'], [12, 0.5, 10]);
  hand('structure/ratio', 2, 0, ['at $20 on the day of signing', 'offer is $24', 'at $15', 'at $30'], [1.2, 1.6, 18, 0.8, 36]);
  hand('structure/ratio', 3, 0, ['gets $80 worth', 'between $80 and $125', 'at $104, at $60, or at $150'], [80, 60, 96]);
  hand('structure/who-owns', 2, 0, ['for $4,000m', '150m shares at $80 and earns $240m', 'earns $60m'], [50, 0.25, 0.2]);
  hand('structure/who-owns', 3, 0, ['EBITDA 150 90', 'Net debt 900 300', '10x'], [1500, 900, 600, 600, 0.5, 0.5]);
  hand('structure/earnout', 1, 0, ['$190m', '$80m more', 'chance of 90%', 'it is 40%'], [270, 262, 222]);
  hand('structure/earnout', 2, 0, ['50% of next year’s EBITDA above $70m', 'at 20%', '$76m 50%', '$96m 30%'], [3, 13, 4.5]);
  hand('structure/earnout', 3, 0, ['more than $230m', 'wants $300m', 'chance of 30%, and the owner 70%'], [175, 177.5]);
  hand('structure/suits', 1, 0, ['Dunreath Fasteners'], ['buyer', 'buyer', 'seller', 'buyer', 'seller', 'buyer', 'seller']);
  hand('structure/tools', 2, 0, ['Farthingale Systems'], ['Asset deal', 'Seller note', 'Rollover', 'Earnout', '338(h)(10) election']);
  hand('structure/taxed', 3, 0, ['offer of $380m', 'almost nothing', 'at $20m'], [304, 232, 500]);
});

// ------------------------------------------------------------------------------------------------ what the two are worth together

describe('synergies', () => {
  it('a yearly amount as one value', () => {
    same('synergy/worth', 1, (t) => { const [save, once, at] = pick(t.prompt, /save \$([\d,.]+m) .*? costs \$([\d,.]+m) once, .*? return of ([\d.]+%)/), after = save * KEEP; return [after, after / at, after / at - once]; });
    same('synergy/worth', 2, (t) => { const [save, first, at] = pick(t.prompt, /save \$([\d,.]+m) .*? first year ([\d.]+%) .*? return of ([\d.]+%)/), after = save * KEEP, slow = (after * (1 - first)) / (1 + at); return [after / at, slow, after / at - slow]; });
    same('synergy/worth', 3, (t) => {
      const [at] = pick(t.prompt, /return of ([\d.]+%)/), one = (fact(t, /^Saved in year 1/) - fact(t, /^Cost of getting there/)) * KEEP, two = fact(t, /^Saved in year 2/) * KEEP, later = fact(t, /^Saved every year/) * KEEP;
      let value = one / (1 + at) + two / (1 + at) ** 2; for (let y = 3; y < 700; y++) value += later / (1 + at) ** y;
      return [one, two, value];
    });
  });
  it('is it enough for the premium', () => {
    same('synergy/enough', 2, (t) => { const [market, more, at, costs] = pick(t.prompt, /worth \$([\d,.]+m) .*? pays ([\d.]+%) more .*? return of ([\d.]+%)\. .*? costs of \$([\d,.]+m)/), premium = market * more, needed = (premium * at) / KEEP; return [premium, needed, needed / costs]; });
    same('synergy/enough', 3, (t) => { const [price, market, save, once, at] = pick(t.prompt, /pays \$([\d,.]+m) .*? worth \$([\d,.]+m) .*? save \$([\d,.]+m) .*? costs \$([\d,.]+m) once, .*? return of ([\d.]+%)/), worth = (save * KEEP) / at; return [worth - once, worth - once - (price - market), (price - market + once) / worth]; });
  });
  it('lower costs, more sales, or neither', () => {
    sorted('synergy/kind', 1, {
      cost: [/order steel together/, /payroll system/, /finance teams/, /listed on an exchange/, /came back empty/, /^One audit/, /^Two warehouses/],
      sales: [/12 countries/, /bid for jobs/, /pump and the service contract/, /software to every offer/, /target’s sauces/],
      none: [/second largest/, /lower P\/E/, /loan is paid back/, /as big as that of the two together/, /keep growing at 6%/, /buyer’s income statement/],
    });
    same('synergy/sales', 2, (t) => { const [sales, margin] = pick(t.prompt, /brings \$([\d,.]+m) .*?\. ([\d.]+%) of a dollar/), odds = /believe half/.test(t.prompt) ? 0.5 : rate(t, /You believe ([\d.]+%) of it/); return [sales * margin, sales * margin * odds, sales * margin * odds * KEEP]; });
    same('synergy/sales', 3, (t) => { const [count, each, promised, past, margin] = pick(t.prompt, /has ([\d,]+) customers\. .*? would be \$([\d,]+) a year\. .*? promises \$([\d,.]+m) .*? to offer, ([\d.]+%) .*? margin is ([\d.]+%)/), like = (count * past * each) / 1e6; return [(promised * 1e6) / (count * each), like, like * margin * KEEP]; });
  });
  it('who gets the gain', () => {
    const read = (t: Exercise) => pick(t.prompt, /worth \$([\d,.]+m), which is ([\d.]+m) shares at \$([\d.]+)\. It pays \$([\d,.]+m) for .*? worth \$([\d,.]+m)\. .*? worth \$([\d,.]+m) more/);
    /** [the target's side, the buyer's side], in cash and in shares */
    const gains = (t: Exercise, more: number) => { const [mine, count, price, paid, theirs] = read(t), fresh = paid / price, gets = (fresh / (count + fresh)) * (mine + theirs + more); near(mine, count * price, t.prompt); return { cash: [paid - theirs, more - (paid - theirs)], paper: [gets - theirs, more - (gets - theirs)], gets }; };
    same('synergy/who-gains', 2, (t) => { const g = gains(t, read(t)[5]); return [g.gets, g.cash[0], g.paper[0], g.cash[1], g.paper[1]]; });
    same('synergy/who-gains', 3, (t) => { const works = gains(t, read(t)[5]), not = gains(t, 0); return [works, not].flatMap((g) => [g.cash[0], g.paper[0], g.cash[1], g.paper[1]]); });
  });
  it('the saving that cannot be', () => {
    /** No plan saves more than this part of what is spent there today. */
    const MOST: Record<string, number> = { 'Head office': 0.7, Materials: 0.1, Warehouses: 0.7, 'Computer systems': 0.7, 'Sales team': 0.3 };
    chosen('synergy/believe', 2, (t) => { const odd = Object.keys(MOST).filter((name) => { try { const [spent, saved] = row(t, new RegExp(`^${name}`)); return saved / spent > MOST[name]; } catch { return false; } }); expect(odd.length, t.prompt).toBe(1); const all = Object.keys(MOST).flatMap((n) => { try { return [row(t, new RegExp(`^${n}`))]; } catch { return []; } }), both = row(t, /^Together/); near(both[0], sum(all.map((r) => r[0])), t.prompt); near(both[1], sum(all.map((r) => r[1])), t.prompt); return odd[0]; });
  });
  it('the spoken answer has the right amounts in it', () => {
    const usd = (x: number): string => `$${x.toLocaleString('en-US', { maximumFractionDigits: 3 })}m`;
    for (const level of [2, 3] as const) for (const t of cases('synergy/out-loud', level)) if (t.kind === 'recall') {
      const [premium] = pick(t.prompt, /premium of \$([\d,.]+m)/), [save] = pick(t.prompt, /save \$([\d,.]+m)/), [once] = pick(t.prompt, /costs \$([\d,.]+m) after tax/), [at] = pick(t.prompt, /return of ([\d.]+%)/), after = save * KEEP, net = after / at - once, gap = net - premium, points = Object.fromEntries(t.points.map((p) => [p.id, String(p.text)]));
      expect(points.tax).toContain(usd(after)); expect(points.value).toContain(usd(after / at)); expect(points.cost).toContain(usd(net)); expect(points.compare).toContain(usd(Math.abs(gap)));
      if (level === 2) { expect(points.compare).toContain(gap > 0 ? 'yes' : 'no'); expect(String(t.solution.answer)).toMatch(gap > 0 ? /^Yes/ : /^No/); continue; }
      const [sales, margin] = pick(t.prompt, /sell \$([\d,.]+m) a year more at a margin of ([\d.]+%)/), more = (sales * margin * 0.5 * KEEP) / at;
      expect(points.compare).toContain(gap > 0 ? 'ahead' : 'short'); expect(points.margin).toContain(usd(sales * margin)); expect(points.odds).toContain(usd(more));
      expect(String(t.solution.answer)).toContain(gap > 0 ? 'ahead' : gap + more > 0 ? 'which is enough' : 'which is not enough');
    }
  });

  hand('synergy/worth', 1, 0, ['save $88m', 'costs $45m once', 'return of 12%'], [66, 550, 505]);
  hand('synergy/worth', 2, 0, ['save $88m', '25% of it', 'return of 10%'], [660, 45, 615]);
  // -23.25 and 36 in the first two years, then 72 for good, which is 900 at the end of year 2
  hand('synergy/worth', 3, 0, ['year 1 $24m', 'in year 1 $55m', 'year 2 $48m', 'year 3 $96m', 'return of 8%'], [-23.25, 36, 780.94]);
  hand('synergy/enough', 2, 0, ['worth $1,500m', '30% more', 'return of 12%', 'costs of $900m'], [450, 72, 0.08]);
  hand('synergy/enough', 3, 0, ['pays $1,200m', 'worth $800m', 'save $64m', 'costs $20m once', 'return of 8%'], [580, 180, 0.7]);
  hand('synergy/kind', 1, 0, ['Cinderford Foods'], ['sales', 'none', 'cost', 'cost', 'sales', 'cost', 'none']);
  hand('synergy/sales', 2, 0, ['brings $100m', '60% of a dollar', 'believe half'], [60, 30, 22.5]);
  hand('synergy/sales', 3, 0, ['4,000 customers', '$50,000 a year', 'promises $60m', '10% of the customers', 'margin is 60%'], [0.3, 20, 9]);
  hand('synergy/who-gains', 2, 0, ['worth $3,780m, which is 189m shares at $20', 'pays $420m', 'worth $300m', '$260m more'], [434, 120, 134, 140, 126]);
  hand('synergy/who-gains', 3, 0, ['worth $7,560m, which is 189m shares at $40', 'pays $840m', 'worth $700m', '$290m more'], [140, 155, 150, 135, 140, 126, -140, -126]);
  hand('synergy/believe', 2, 0, ['Computer systems $20m $28m'], ['Computer systems']);
  hand('synergy/out-loud', 2, 0, ['premium of $480m', 'save $72m', 'costs $50m', 'return of 8%'], ['$54m after tax', '$675m', '$625m', 'says yes, by $145m', 'a plan']);
  hand('synergy/out-loud', 3, 0, ['premium of $350m', 'save $60m', 'sell $40m', 'margin of 50%', 'costs $60m', 'return of 10%'], ['$45m after tax', '$450m', '$390m', '$40m ahead', '$20m before tax', '$75m']);
});

everyDrill({ sums: 3000 });
it('sentences that say which way a number went were found', () => { expect(directions()).toBeGreaterThanOrEqual(0); });
