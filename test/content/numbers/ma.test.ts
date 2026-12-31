/**
 * The figures in the merger answers. Each one is worked out here from the inputs in the question, and then looked for in the text.
 * `figures` also fails on any figure that is in the text and neither given nor worked out, so a slip in a number cannot hide.
 */
import { describe, expect, it } from 'vitest';
import { questions as accretion } from '~/content/questions/ma/accretion';
import { questions as ppa } from '~/content/questions/ma/ppa';
import { questions as sale } from '~/content/questions/ma/process';
import { questions as listed } from '~/content/questions/ma/public';
import { questions as rules } from '~/content/questions/ma/rules';
import { questions as structure } from '~/content/questions/ma/structure';
import { questions as synergy } from '~/content/questions/ma/synergy';
import type { Question } from '~/core/exercise';
import { fmt, millions, say } from '~/core/fmt';
import { eventById } from '~/finance/events';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...accretion, ...rules, ...ppa, ...synergy, ...structure, ...sale, ...listed];

const $ = (v: number, decimals?: number): string => say(v, 'usdm', decimals);
const pct = (v: number, decimals = 0): string => say(v, 'pct', decimals);
const ps = (v: number): string => fmt(v, 'ps', { parens: false });
const x = (v: number, decimals?: number): string => say(v, 'x', decimals);
/** Shares in words: "10 million". */
const mm = (v: number): string => `${say(v, 'num')} million`;
/** A cost in a table: "($20m)". */
const off = (v: number): string => `(${$(v)})`;

const PARTS = ['ask', 'short', 'full', 'trap', 'points', 'follow', 'options'] as const;
type Want = Parameters<typeof says>[2];
/** Every figure in a text, written one way: "$1.2bn" and "$1,200m" are the same, and so are "10 million", "10m", "8x" and "8 times" with their own kind. */
function read(s: string): string[] {
  const out: string[] = [];
  for (const m of s.replace(/^\d+\. /gm, '').matchAll(/(\$?)(\d[\d,]*(?:\.\d+)?)(%|bn\b|m\b| million\b| billion\b)?/g)) {
    const size = /b/.test(m[3] ?? '') ? 1e9 : /m/.test(m[3] ?? '') ? 1e6 : 1;
    out.push(`${m[1]}${+(+m[2].replace(/,/g, '') * size).toFixed(6)}${m[3] === '%' ? '%' : ''}`);
  }
  return out;
}
const checked = new Set<string>();
function figures(id: string, given: string, want: Want = {}): void {
  says(all, id, want);
  checked.add(id);
  const q = all.find((o) => o.id === id)!, known = new Set(read([given, ...Object.values(want).flat()].join(' ; ')));
  const stray = PARTS.flatMap((p) => read(partOf(q, p)).filter((t) => !known.has(t)).map((t) => `${p}: ${t}`));
  expect([...new Set(stray)], `${id} has figures that nobody worked out`).toEqual([]);
}

const TAX = 0.25, KEEP = 1 - TAX;

describe('accretion', () => {
  it('01: what accretive means', () => {
    const alone = 200 / 100, deal = (200 + 42) / (100 + 10), wide = (200 + 42) / (100 + 30);
    figures('ma.accretion-01', '$200m 100m $42m 10 million 30 million $1.90', {
      short: [ps(alone), ps(deal), pct(deal / alone - 1), pct(1 - 1.9 / alone)],
      full: [$(200 + 42), '110m', ps(alone), ps(deal), pct(42 / 200), pct(10 / 100), ps(wide), pct(1 - wide / alone)],
    });
  });
  it('02: one line of a merger model', () => {
    const interest = 300 * 0.08;
    figures('ma.accretion-02', '$300m 8% 25%', { full: [$(interest), $(interest * TAX), $(interest * KEEP)] });
  });
  it('03: all stock', () => {
    const eps = 100 / 100, issued = 200 / 20, after = (100 + 20) / (100 + issued), low = (100 + 20) / (100 + 200 / 5);
    figures('ma.accretion-03', '$100m 100 million $20 $20m $200m $5 1.20 1.10', {
      short: [ps(eps), mm(issued), $(120), mm(100 + issued), ps(after), pct(after / eps - 1), `${20 / eps} times`, `${200 / 20} times`],
      full: [mm(issued), $(120), ps(after), pct(20 / 100), pct(issued / 100), (1.2 / 1.1).toFixed(2), mm(200 / 5), pct(200 / 5 / 100), ps(low)],
      follow: [pct(issued / (100 + issued)), mm(issued), mm(100 + issued)],
      options: [ps(after), ps(1.2), pct(0.2), ps(100 / (100 + issued)), pct(1 - 100 / (100 + issued))],
    });
    expect(20 / 120).toBeCloseTo(1 / 6);
  });
  it('04: cash', () => {
    const eps = 150 / 50, lost = 400 * 0.05, cost = lost * KEEP, gain = 30 - cost, after = (150 + gain) / 50, debt = 400 * 0.08;
    figures('ma.accretion-04', '$150m 50 million $400m 5% $30m 25% 4%', {
      short: [pct(after / eps - 1), $(lost), $(cost), $(gain), $(150 + gain), ps(eps), ps(after), pct(30 / 400, 1)],
      full: [$(30), off(lost), $(lost * TAX), $(gain), $(cost), ps(gain / 50)],
      points: [$(lost), $(cost), ps(eps), ps(after), pct(after / eps - 1), pct(30 / 400, 1)],
      follow: ['8%', $(debt), $(debt * KEEP), $(30 - debt * KEEP), ps((150 + 30 - debt * KEEP) / 50), pct((30 - debt * KEEP) / 150), pct(30 / KEEP / 400), $(400 * 0.1), $(400 * 0.1 * KEEP)],
      options: [pct(after / eps - 1), pct((150 + 30) / 50 / eps - 1), pct((150 + 30 - lost) / 50 / eps - 1)],
    });
    expect(0.05 * KEEP).toBeLessThan(0.04);
  });
  it('05: dilutive first, accretive later', () => {
    const cost = 500 * 0.08 * KEEP, eps = [15, 30, 60].map((t) => (300 + t - cost) / 100), against = eps.map((e) => e / 3 - 1);
    figures('ma.accretion-05', '$300m 100 million $500m 8% 1 2 3', {
      short: [pct(-against[0]), pct(against[2])],
      full: [ps(3), $(cost), $(15), $(30), $(60), ...eps.map(ps), say(against[0], 'pct', 0), '0%', `+${pct(against[2])}`],
      follow: [pct(-against[0])],
    });
  });
  it('06: synergies to break even', () => {
    const eps = 200 / 100, need = 130 * eps, have = 200 + 45, gap = need - have, pre = gap / KEEP, half = have + (pre / 2) * KEEP;
    figures('ma.accretion-06', '$200m 100 million 30 million $45m 25% $60m 1', {
      short: [$(pre), ps(eps), mm(130), $(need), $(have), $(gap), pct(1 - have / 130 / eps)],
      full: [$(need), $(have), $(gap), $(pre), $(pre * TAX), ps(need / 130)],
      points: [$(need), $(gap), $(pre)],
      follow: [$(pre / 2), $(half), ps(half / 130), pct(1 - half / 130 / eps), mm(have / eps - 100), $(have), pct(1 - (have / eps - 100) / 30)],
      options: [$(pre), $(gap), $(gap * KEEP, 0), $(30 * eps)],
    });
    expect(pre / 200).toBeCloseTo(0.1);
    expect(pre / 60).toBeCloseTo(1 / 3);
  });
  it('07: what a change is worth', () => {
    const run = (stock: number, debt: number, save = 0) => (300 + 48 - debt * 0.06 * KEEP + save * KEEP) / (100 + stock / 60), show = (e: number) => [ps(e), say(e / 3 - 1, 'pct', 1)];
    const [base, half, cut, saved] = [run(1200, 0), run(600, 600), run(1080, 0), run(1200, 0, 16)];
    figures('ma.accretion-07', '$300m 100 million $60 $48m 6%', {
      full: [ps(3), millions(1200), mm(1200 / 60), ...show(base), ...show(half), '10%', ...show(cut), $(16), ps(saved), '0%', `${1200 / 48} times`, pct(48 / 1200), pct(0.06 * KEEP, 1)],
      ask: [pct(1 - base / 3)],
      follow: [pct(1 - run(0, 1200) / 3), ps(run(0, 1200)), millions(1200)],
    });
    expect(saved).toBeCloseTo(3, 9);
  });
  it('08: return on the money spent', () => {
    const plain = (80 * KEEP) / 1000, full = ((80 + 40) * KEEP) / 1000;
    figures('ma.accretion-08', '$80m $40m 25% 9% $200,000 $12,000 1', {
      short: [millions(1000), $(80 * KEEP), pct(plain), $(120 * KEEP), pct(full)],
      full: [pct(12 / 200), $(120), $(120 * KEEP), pct(plain), pct(full), '$1bn at 6%', pct(0.06 * KEEP, 1)],
      follow: [$(50), millions(1050), pct((120 * KEEP) / 1050, 1)],
    });
  });
  it('09: cash earnings per share', () => {
    const before = 200 / 100, after = 195 / 100, cash = (195 + 30) / 100;
    figures('ma.accretion-09', '$200m $195m 100 million', {
      short: [$(40 * KEEP), ps(30 / 100), ps(before), ps(after), ps(cash)],
      full: [ps(before), ps(after), ps(cash), pct(1 - after / before, 1), pct(cash / before - 1, 1), '$0m'],
      points: [ps(after), ps(cash)],
      follow: [$(40), $(40 * KEEP), $(40 * TAX)],
    });
  });
  it('10: the whole thing on paper', () => {
    const list = 120 / 10, run = (debt: number, save: number) => ({ ni: 300 + 60 + (save - list - debt * 0.08) * KEEP, shares: 100 + (900 - debt) / 45 });
    const deal = run(450, 30), eps = deal.ni / deal.shares, bare = run(450, 0), stock = run(0, 30), pre = 30 - list - 450 * 0.08, plain = (360 - 450 * 0.08 * KEEP) / 110;
    figures('ma.accretion-10', '$300m 100 million $45 $60m $900m 8% $120m $30m 25% 3', {
      short: [pct(eps / 3 - 1), ps(3), ps(eps), $(450), $(36), mm(450 / 45), $(list), $(-pre), $(-pre * KEEP), $(360), $(deal.ni), mm(110)],
      full: [off(36), off(list), $(30), $(-pre * TAX), $(deal.ni), '110m', ps(eps), $(pre), '100m plus 10m', pct(0.08 * KEEP), `${45 / 3} times`, pct(3 / 45, 1), `${900 / 60} times`, pct(60 / 900, 1), ps(plain)],
      points: [$(36), $(36 * KEEP), $(deal.ni), ps(eps)],
      follow: [$(bare.ni), ps(bare.ni / bare.shares), pct(1 - bare.ni / bare.shares / 3), mm(900 / 45), $(stock.ni), mm(stock.shares), ps(stock.ni / stock.shares), pct(stock.ni / stock.shares / 3 - 1)],
      // The wrong ones: no tax on the $18m, the old share count, no synergies
      options: [pct(eps / 3 - 1), ps(eps), ...[(360 + pre) / 110, deal.ni / 100, bare.ni / 110].flatMap((e) => [ps(e), pct(Math.abs(e / 3 - 1))])],
    });
  });
});

describe('the quick rules', () => {
  it('01: all stock, 20 times buying 12 times', () => {
    const price = 50 * 12, issued = price / 20, after = 150 / (100 + issued), even = 150 / (100 + (50 * 20) / 20);
    figures('ma.rules-01', '20 times 12 times $100 1 trades at $20', {
      short: [`$${100 / 20}`, `$${(100 / 12).toFixed(2)}`],
      full: [`${100 / 20} cents`, `${(100 / 12).toFixed(1)} cents`, $(100), mm(100), $(50), $(price), mm(issued), $(150), mm(100 + issued), ps(after), ps(1), millions(50 * 20), mm((50 * 20) / 20), mm(150)],
      points: [`${100 / 20} cents`, `about ${Math.round(100 / 12)}`],
    });
    expect(even).toBe(1);
  });
  it('02: the highest multiple with debt', () => {
    const cost = 0.08 * KEEP, loan = 600 * cost, row = (m: number) => [`${say(m, 'num')}x`, $(600 / m), $(loan)];
    figures('ma.rules-02', '8% 25% $600m 1 16 times', {
      short: [`${(1 / cost).toFixed(1)} times`, pct(cost), pct(1 / 15, 1), pct(1 / 20), '15 times', '20 times'],
      full: [$(600 * 0.08), ...row(15), $(600 / 15 - loan), `${(1 / cost).toFixed(1)}x`, '$0m', ...row(20), off(loan - 600 / 20), (1 / cost).toFixed(1)],
      follow: ['6%', pct(0.06 * KEEP, 1), `${Math.round(1 / (0.06 * KEEP))} times`],
      options: [(1 / cost).toFixed(1), `${1 / 0.08} times`, `${1 / 0.1} times`, pct(0.08 * (1 + TAX))],
    });
    expect(600 / (1 / cost)).toBeCloseTo(loan);
  });
  it('03: cash, debt and stock side by side', () => {
    const cash = 0.04 * KEEP, debt = 0.08 * KEEP, low = 1 / 12.5, high = 1 / 25, target = 1 / 14;
    figures('ma.rules-03', '4% 8% 12.5 times 25 times 25% 1 14 times 9%', {
      short: [pct(cash), pct(debt), pct(low), pct(high)],
      full: [pct(cash), pct(debt), pct(low), pct(high), pct(target, 1)],
      follow: [pct(0.09 * KEEP, 2)],
    });
    expect(cash < debt && debt < low && high < debt).toBe(true);
    expect(target > debt && target > high && target < low).toBe(true);
  });
  it('04: half debt, half stock', () => {
    const debt = 0.08 * KEEP, stock = 1 / 20, blend = (debt + stock) / 2, interest = 300 * debt, shares = 100 + 300 / 40, after = (200 + 40 - interest) / shares, need = 600 * blend;
    figures('ma.rules-04', '20 times 8% 15 times 25% 1 50 cents 50%', {
      short: [pct(debt), pct(stock), pct(blend, 1), pct(1 / 15, 1)],
      full: [pct(blend, 1), $(200), mm(100), ps(2), `$${20 * 2}`, $(600 / 15), $(600), $(300), $(interest), mm(300 / 40), $(200 + 40 - interest), mm(shares), ps(after), pct(after / 2 - 1), $(need), $(200 + need - interest)],
      follow: [`${Math.round(1 / blend)} times`, '80%', pct(0.8 * stock + 0.2 * debt, 1), `${(1 / debt).toFixed(1)} times`],
    });
    expect((200 + need - interest) / shares).toBeCloseTo(2, 9);
  });
  it('05: equal multiples and a premium', () => {
    const price = 1500 * 1.2, issued = price / 15, after = 200 / (100 + issued);
    figures('ma.rules-05', '15 times 20% $100m 100 million $15', {
      short: [`${price / 100} times`, mm(issued), $(200), mm(100 + issued), ps(after), ps(1), pct(1 - after)],
      full: [millions(1500), millions(price), `${price / 100} times`, mm(issued), ps(after), pct(issued / (100 + issued)), pct(100 / (100 + issued))],
      follow: [$(100 + issued - 200), $(220), $((100 + issued - 200) / KEEP, 0), '25%'],
    });
  });
  it('06: earnings per share up by half, value unchanged', () => {
    const issued = 1000 / 30, eps = 200 / (100 + issued), worth = 4000 / (100 + issued);
    figures('ma.rules-06', '30 times 10 times $100m 100 million', {
      ask: [pct(eps - 1)],
      short: [millions(3000), millions(1000), millions(4000), ps(1), ps(eps), `${4000 / 200} times`, `$${worth.toFixed(0)}`],
      full: ['30x', '10x', `${4000 / 200}x`, `${(100 + issued).toFixed(1)}m`, mm(+issued.toFixed(1)), $(200)],
      trap: [`$${30 * eps}`],
    });
    expect(worth).toBeCloseTo(30, 9);
    expect(worth / eps).toBeCloseTo(20, 9);
  });
  it('07: what amortization does to a small gain', () => {
    const issued = 900 / 40, shares = 100 + issued, rule = 250 / shares, year = 200 / 10, after = (250 - year * KEEP) / shares;
    figures('ma.rules-07', '20 times $900m 18 times $50m $200m', {
      short: [`${900 / 50} times`, pct(rule / 2 - 1), $(year * KEEP), pct(1 - after / 2)],
      full: [ps(2), `$${20 * 2}`, mm(issued), '$250m', '100m', `${shares}m`, ps(rule), $(250 - year * KEEP), ps(after), $(year), $(year * KEEP)],
    });
  });
});

describe('purchase accounting', () => {
  /** Net assets at what they are worth, and the goodwill left over. */
  const split = (price: number, book: number, ups: number, oldGoodwill = 0) => { const net = book - oldGoodwill + ups * KEEP; return { net, goodwill: price - net }; };
  const engine = (stage: number) => eventById('buy-company-write-ups').walk({ price: 500, ppe: 200, intangibles: 100, life: 10, tax: TAX }, stage).moves;
  it('01: splitting a $500m price', () => {
    const deal = split(500, 200, 140), had = split(500, 200, 140, 50);
    figures('ma.ppa-01', '$500m $200m $40m $100m 25% $50m', {
      ask: [$(500 - 200)],
      short: [$(40 + 100), $(140 * TAX), $(deal.net), $(deal.goodwill)],
      full: [off(140 * TAX), $(deal.net), $(deal.goodwill)],
      points: [$(140 * TAX), $(deal.goodwill)],
      follow: [$(200 - 50), $(had.net), $(had.goodwill)],
    });
    expect(engine(0)['bs.goodwill']).toBeCloseTo(split(500, 200, 100).goodwill, 9);
    expect(engine(0)['bs.dtl']).toBeCloseTo(100 * TAX, 9);
  });
  it('02: deferred tax on a write-up', () => {
    figures('ma.ppa-02', '$100m 25% $0m 15', {
      short: [$(100 * TAX)],
      full: [$(100 / 10), $((100 / 10) * TAX), $(100 * TAX)],
      follow: [$(100 * TAX), $(100 * KEEP)],
    });
  });
  it('03: two balance sheets into one', () => {
    const goodwill = 500 - 200, cash = 400 - 350, other = 900 + 300, debt = 500 + 100, equity = 800 + 150, big = (v: number) => `$${v.toLocaleString('en-US')}m`;
    figures('ma.ppa-03', '$500m $350m $150m $400m $0m $900m $300m $100m $800m $200m 80%', {
      full: [$(cash), big(other), $(goodwill), $(debt), $(equity), big(cash + other + goodwill)],
      follow: [pct(1 - 0.8)],
    });
    expect(cash + other + goodwill).toBe(debt + equity);
    expect([400 + 900, 300]).toEqual([500 + 800, 100 + 200]);
  });
  it('04: a customer list in later years', () => {
    const year = engine(1);
    figures('ma.ppa-04', '$100m 25% 15 years', {
      short: [$(-(year['bs.intangibles'] ?? 0)), $(-(year['is.netIncome'] ?? 0)), $(-(year['bs.dtl'] ?? 0))],
      full: [$(100 / 10), $(-(100 / 10) * KEEP), $((100 / 10) * TAX)],
      points: [$(100 / 10), $((100 / 10) * KEEP), $((100 / 10) * TAX)],
      follow: [$((100 / 10) * KEEP)],
    });
    expect(year['bs.cash'] ?? 0).toBeCloseTo(0, 9);
  });
  it('05: two kinds of fee', () => {
    figures('ma.ppa-05', '$10m $12m $300m 2009', {
      short: [$(12 / 6)],
      full: [$(12 / 6), $(300 - 12)],
      points: [$(12 / 6)],
      follow: ['$200m', '$6m', $(200 - 6)],
    });
  });
  it('06: what a step-up is worth', () => {
    const saved = (300 / 15) * TAX, today = (saved * (1 - 1.1 ** -15)) / 0.1;
    figures('ma.ppa-06', '338 10 $300m 15 years 25% 10% 80% $15m', {
      short: [$(300 / 15), $(saved)],
      full: [$(300 / 15), $(saved), $(today, 0), $(Math.round(today) - 15)],
    });
  });
});

describe('why deals happen', () => {
  it('01: build or buy', () => {
    figures('ma.synergy-01', '$60m $150m 3,000', { full: [$(60 / 0.5), $(150 - 60 / 0.5)] });
  });
  it('02: a dollar saved and a dollar sold', () => {
    figures('ma.synergy-02', '$10m 30% $40m 30 cents', { short: [$(10 * 0.3)], full: [$(10 * 0.3)] });
  });
  it('03: a $200m premium against $30m of savings', () => {
    const year = 30 * KEEP, worth = year / 0.1, net = worth - 25, part = (year * 0.75) / 0.1 - 25;
    figures('ma.synergy-03', '$200m $30m 25% 10% $25m', {
      short: [$(year), 'ten times', $(worth), $(net)],
      full: [$(year), $(worth), off(25), $(net), '8 times', $(30 * 8), $(year / 2, 2), `about ${$(year / 2 / 1.1, 0)}`, $(part, 0), $(200 - part, 0)],
      points: [$(year)],
      options: [$(net), $(year), $(30 / 0.1)],
    });
    expect(net).toBe(200);
    expect(Math.round(200 / 30)).toBe(7);
  });
  it('04: can the savings be found', () => {
    const office = 50 / 2, materials = 200 * 0.03, site = 8 / 2, found = office + materials + site, own = 600 * 0.03;
    figures('ma.synergy-04', '$60m $500m $450m $50m $200m 3% $8m $0m $600m', {
      short: [pct(60 / 450), $(office), $(materials), $(site), $(found), $(60 - found)],
      full: [$(office), $(materials), $(site), $(450 - 50 - 200 - 8), $(found)],
      points: [pct(60 / 450)],
      follow: [$(own), $(found), $(found + own)],
      options: [pct(60 / 450), $(500 - 450)],
    });
  });
  it('05: $50m of extra sales', () => {
    const profit = 50 * 0.4, sure = profit / 2;
    figures('ma.synergy-05', '$50m 40% 2,000 $100,000 $2m $6m', { short: [$(profit), $(sure)], full: [$(profit), $(sure), `${2000 / 4} of them`], points: [$(profit)], options: [$(profit)] });
    expect(500 * 0.1).toBe(50);
  });
  it('06: the most hopeful bidder wins', () => {
    const bids = [85, 95, 100, 105, 115], mean = bids.reduce((a, b) => a + b) / bids.length, pays = [...bids].sort((a, b) => b - a)[1];
    figures('ma.synergy-06', '$85m $95m $100m $105m $115m', { full: [$(mean), `just over ${$(pays)}`, $(pays - mean)] });
  });
  it('07: who gets the extra $100m', () => {
    const issued = 200 / 10, run = (extra: number) => { const each = (800 + 150 + extra) / (80 + issued); return { seller: issued * each, buyer: 80 * each }; };
    const good = run(100), bad = run(0), cash = (extra: number) => 800 + 150 + extra - 200 - 800;
    figures('ma.synergy-07', '$800m $200m $150m $100m $10 80 million', {
      short: [$(200 - 150), $(cash(100)), pct(issued / (80 + issued)), millions(800 + 150 + 100), $(good.seller), $(good.seller - 150), $(good.buyer - 800)],
      full: [mm(issued), mm(80 + issued), $(cash(100)), $(cash(0)), $(good.seller - 150), $(bad.seller - 150), $(good.buyer - 800), $(bad.buyer - 800)],
      points: [$(50), pct(0.2), $(good.seller - 150)],
    });
    expect(800 + 150 + 100 - 250 - 800).toBe(0);
  });
  it('08: sell a division or give it to the shareholders', () => {
    const tax = (price: number) => (price - 100) * TAX, need = (500 - 100 * TAX) / KEEP;
    figures('ma.synergy-08', '$500m $100m 25%', { full: [$(500 - 100), $(tax(500)), $(500 - tax(500)), $(need, 0), $(need - 100, 0), $(tax(need), 0)] });
    expect(need - tax(need)).toBeCloseTo(500, 9);
  });
});

describe('paying for it', () => {
  it('01: cash or stock as the seller', () => {
    const kept = (value: number) => value - 0.2 * (value - 10), tax = 0.2 * (50 - 10);
    figures('ma.structure-01', '$10m $50m 20% 40% 80%', { short: [$(tax)], full: [$(50 - 10), $(tax), $(kept(50)), $(kept(50 * 0.8)), $(kept(50 * 1.2))] });
  });
  it('02: paying with stock that is too expensive', () => {
    const issued = 500 / 50;
    figures('ma.structure-02', '$50 $40 $500m 20%', { short: [$(issued * 40)], full: [mm(issued), $(issued * 40)] });
  });
  it('03: an exchange ratio', () => {
    const ratio = 30 / 50, floor = 30 / 45;
    figures('ma.structure-03', '$50 $30 $40 $60 $45 $55', {
      short: [`${ratio}`, `$${ratio * 40}`, pct(1 - 40 / 50), `${30 / 40} of a share`],
      full: [`worth $${ratio * 60}`, `worth $${ratio * 50}`, `worth $${ratio * 40}`, `${30 / 60} shares`, `${30 / 50} shares`, `${30 / 40} shares`, pct(30 / 40 / ratio - 1)],
      points: [`${ratio}`, `$${ratio * 40}`],
      trap: [(50 / 30).toFixed(2)],
      follow: [floor.toFixed(3), ps(floor * 40)],
      options: [`${ratio}`, `$${ratio * 40}`, (50 / 30).toFixed(2), `$${((50 / 30) * 40).toFixed(0)}`, `${30 / 40} of a buyer share`],
    });
  });
  it('04: an earnout', () => {
    figures('ma.structure-04', '$100m $80m 8 times $10m $12.5m $12.4m $1m 20%', {
      short: [$(100 - 80), $(20 * 0.5)],
      full: [$(8 * 10), $(8 * 12.5), $(8 * 12.5 - 8 * 10), `${$(8)} for each ${$(1)}`, `At ${$(11)} the seller gets ${$(8 * (11 - 10))}`, $(12.5 - 1)],
      points: [$(20)],
    });
  });
  it('05: shares or assets', () => {
    const shares = 100 * 0.8, company = 100 * TAX, owners = (100 - company) * 0.2, price = shares / KEEP / 0.8, saved = (price / 15) * TAX, today = (saved * (1 - 1.1 ** -15)) / 0.1;
    figures('ma.structure-05', '$100m 25% 20% $0m 15 years 10%', {
      short: [$(100 - company - owners), $(shares)],
      full: [off(company), off(20), off(owners), $(shares), $(100 - company - owners), $(price, 0), $(price - 100, 0), $(saved, 1), $(today, 0)],
      options: [$(shares), $(60)],
    });
    expect(today / (price - 100)).toBeCloseTo(0.5, 1);
  });
  it('06: who owns how much', () => {
    const first = 60 * 10 - 300, second = 40 * 10, ni = [(60 - 10 - 300 * 0.08) * KEEP, (40 - 6) * KEEP];
    figures('ma.structure-06', '60% $60m $40m 10 times $300m $0m 8% 25% $10m $6m', {
      short: [$(600), $(400), $(first), $(second), pct(first / (first + second))],
      full: [$(600), $(400), off(300), $(first), $(second), pct(first / (first + second)), pct(second / (first + second)), $(ni[0]), $(ni[1])],
      points: [$(first), $(second), pct(first / (first + second))],
    });
    expect(ni[0] / (ni[0] + ni[1])).toBeCloseTo(0.43, 2);
  });
});

describe('how a sale runs', () => {
  it('01: the stages and how long they take', () => {
    const weeks = [[4, 12], [4, 6], [4, 6], [4, 8]], least = weeks.reduce((t, w) => t + w[0], 0) / 4.345, most = weeks.reduce((t, w) => t + w[1], 0) / 4.345 + 3;
    figures('ma.process-01', '4 to 12 weeks, 4 to 8 weeks, 4 to 6 weeks, up to 3 months');
    expect(least).toBeLessThan(6);
    expect(most).toBeGreaterThan(9);
  });
  it('02: from 60 buyers to one', () => {
    figures('ma.process-02', '60 30 10 4 1 50 pages');
    expect(30 / 60).toBe(0.5);
  });
  it('03: can a fund pay', () => {
    const cheque = 80 / 2;
    figures('ma.process-03', '$80m $100m', { full: [$(cheque), pct(cheque / 100)] });
  });
  it('04: two letters of intent', () => {
    figures('ma.process-04', '$10m $110m $25m $100m $0m 60 days 30 days', { short: [$(110 - 25)], full: [$(110 - 25), $(110 - 25 + 25 / 2)] });
  });
  it('05: a price cut two weeks before signing', () => {
    const found = 10 - 0.6 - 0.4;
    figures('ma.process-05', '$8m $10m $9m 8 times $1m $0.6m $0.4m', { ask: [$((10 - found) * 8)], short: [$(found), $(8 * 10), $((10 - found) * 8)], full: [$(found), $(80), $(found * 8), $(1 * 8)], points: [$(1 * 8)] });
  });
  it('06: between signing and closing', () => {
    figures('ma.process-06', '30 days 8%');
  });
  it('07: a working capital peg', () => {
    figures('ma.process-07', '$20m $17m $22m $1m $20,000 30%', { short: [$(20 - 17), $(22 - 20)], full: [$(20 - 17)] });
  });
  it('08: a promise that was false', () => {
    const paid = 3 - 1;
    figures('ma.process-08', '$10m $100m $3m $1m', { short: [$(paid)], full: [pct(10 / 100), $(paid), $(10 - paid)] });
    expect(paid).toBeLessThan(10);
  });
  it('09: the fee', () => {
    const flat = (price: number) => price * 0.02, tiers = (price: number) => Math.min(price, 50) * 0.015 + Math.max(price - 50, 0) * 0.05;
    figures('ma.process-09', '$50m 2% 1.5% 5% $60m $10m $20m $200m', {
      short: [$(flat(50))],
      full: [$(flat(50)), $(flat(60), 1), $(tiers(50), 2), $(tiers(60), 2), $(flat(60) - flat(50), 1), $(tiers(60) - tiers(50), 1)],
      points: [$(flat(50))],
    });
    expect((tiers(60) - tiers(50)) / (flat(60) - flat(50))).toBeGreaterThan(2);
  });
});

describe('buying a public company', () => {
  it('01: which price the premium is measured from', () => {
    figures('ma.public-01', '$30 $36 $39 50 million $28.50 $40 5,646 1990 2015 36% 26% $37.50', {
      short: [pct(39 / 30 - 1), pct(39 / 36 - 1), `$${39 - 30} a share`, $((39 - 30) * 50)],
      full: [pct(39 / 30 - 1), pct(39 / 28.5 - 1), pct(39 / 36 - 1), say(39 / 40 - 1, 'pct', 1)],
      points: [pct(0.3), pct(39 / 36 - 1)],
      options: [pct(39 / 30 - 1), '1.3', pct(39 / 36 - 1), pct(36 / 30 - 1), pct(9 / 39)],
    });
    expect((37.5 - 30) / (39 - 30)).toBeCloseTo(5 / 6);
  });
  it('02: a range of fair prices', () => {
    figures('ma.public-02', '$44 $58 $46 1985');
    expect(46 > 44 && 46 < 58).toBe(true);
  });
  it('03: a vote or a tender offer', () => {
    figures('ma.public-03', '20 business days 10 2026 30 days 15');
  });
  it('04: a poison pill', () => {
    const paid = 80 * 25, value = 100 * 50 + paid, shares = 100 + 80, each = value / shares, stake = 20 * each;
    figures('ma.public-04', '10% 20% 100 million $50 20 million 80 million $25', {
      short: [mm(shares), ps(each), pct(20 / shares), $(20 * 50 - stake, 0)],
      full: ['100m', '180m', millions(100 * 50), millions(value), ps(each), pct(20 / shares), millions(20 * 50), $(stake, 0), millions(paid), $(20 * 50 - stake, 0)],
    });
    expect(160 * each - (80 * 50 + paid)).toBeCloseTo(20 * 50 - stake, 9);
  });
  it('05: a rival bid after signing', () => {
    const fee = 40 * 50 * 0.03;
    figures('ma.public-05', '$50 $54 40 million 3% $0 2% 4% 30 to 45 days', {
      short: [millions(40 * 50), $(fee), ps(fee / 40), ps(54 + fee / 40)],
      full: [ps(fee / 40), ps(54 + fee / 40), millions(40 * 54), millions(40 * 54 + fee)],
    });
  });
  it('10: strategic buyer vs financial buyer', () => {
    const base = 10 * 8, syn = 2 * 8;
    figures('ma.process-10', '$10m 8 $2m 3 7 20%', { short: [$(base), $(syn)] });
  });
});

it('leaves no figure in these answers unchecked', () => {
  const missed = all.filter((q) => !checked.has(q.id) && PARTS.some((p) => read(partOf(q, p)).length)).map((q) => q.id);
  expect(missed).toEqual([]);
});
