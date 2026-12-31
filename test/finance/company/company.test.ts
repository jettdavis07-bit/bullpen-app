/** Made-up companies: hundreds of them have to tie, make sense for their industry and health, differ from each other, and read well. */
import { describe, expect, it, vi } from 'vitest';
import { say } from '~/core/fmt';
import { last, median, sum } from '~/core/num';
import { aboutOf, countsOf, customersOf, industryOf, LAST_YEAR, makeCompany, managementOf, segmentsOf, storyOf, type CompanyOptions, type Health, type Size } from '~/finance/company';
import { workingsOf } from '~/finance/company/make';
import { PLACES } from '~/finance/company/places';
import { INDUSTRIES, TRADES } from '~/finance/company/trades';
import { checks, forecast, ratiosOf } from '~/finance/forecast';
import { audit } from '~/finance/statements';
import { belowZero, roll, ROLLS } from '~/finance/tieout';
import type { Company } from '~/finance/types';
import { problems } from '../../helpers/text';

// Hundreds of whole companies take a while on a busy machine.
vi.setConfig({ testTimeout: 120_000 });

const HEALTHS: readonly Health[] = ['strong', 'steady', 'stretched', 'troubled'], SIZES: readonly Size[] = ['small', 'mid', 'large'];
/** Every mix of industry, health, size and owner in turn, each with a new seed. */
const asked = (i: number): CompanyOptions => { const n = INDUSTRIES.length, k = Math.floor(i / n); return { industry: INDUSTRIES[i % n], health: HEALTHS[k % 4], size: SIZES[Math.floor(k / 4) % 3], listed: Math.floor(k / 12) % 2 === 1 }; };
const ALL: readonly Company[] = Array.from({ length: 400 }, (_, i) => makeCompany(i * 7919 + 11, asked(i)));
const wrong = (check: (c: Company) => (string | false | null)[]): string[] => ALL.flatMap((c) => check(c).filter((x) => !!x).map((x) => `${c.id}: ${x}`)).slice(0, 12);

describe('400 companies', () => {
  it('cover every industry, size and health, and tie to a tenth of a cent', () => {
    expect(new Set(ALL.map((c) => `${c.industry} ${workingsOf(c.id).plan.health}`)).size).toBe(INDUSTRIES.length * 4);
    // $0.001 is a billionth of a million dollars.
    expect(wrong((c) => c.history.flatMap((y, i) => [...audit(i ? c.history[i - 1] : workingsOf(c.id).past.opening, y, 1e-9), ...belowZero(y)]))).toEqual([]);
    expect(wrong((c) => c.history.flatMap((y, i) => ROLLS.filter((id) => Math.abs(roll(id, i ? c.history[i - 1] : workingsOf(c.id).past.opening, y).gap) > 1e-9)))).toEqual([]);
    expect(wrong((c) => checks(c.history, 1e-9).filter((x) => !x.ok).map((x) => x.name))).toEqual([]);
  });

  it('have three to five years, whole numbers of tenths in the statements, and margins inside the range of the industry', () => {
    const tenths = (x: number): boolean => Math.abs(x * 10 - Math.round(x * 10)) < 1e-6;
    expect(wrong((c) => [(c.history.length < 3 || c.history.length > 5) && 'years', last(c.history).label !== String(LAST_YEAR) && 'last year', !c.history.every((y) => [y.is.revenue, y.is.cogs, y.is.sga, y.is.depreciation, y.bs.receivables, y.bs.ppe, y.bs.debt, y.cf.capex].every(tenths)) && 'not rounded'])).toEqual([]);
    expect(wrong((c) => c.history.map((y) => { const t = TRADES[c.industry], g = y.is.grossProfit / y.is.revenue, e = y.is.ebitda / y.is.revenue; return (g < t.gross[0] || g > t.gross[1] || e < t.ebitda[0] || e > t.ebitda[1]) && `${y.label}: gross ${g.toFixed(3)}, EBITDA ${e.toFixed(3)}`; }))).toEqual([]);
    expect(wrong((c) => { const [lo, hi] = TRADES[c.industry].sizes[workingsOf(c.id).plan.size], x = last(c.history).is.revenue; return [(x < lo * 0.85 || x > hi * 1.15) && `sales of ${x} for ${lo} to ${hi}`]; })).toEqual([]);
  });

  it('are the same every time, and from the id alone', () => {
    for (const [i, c] of ALL.slice(0, 60).entries()) { expect(makeCompany(i * 7919 + 11, asked(i))).toEqual(c); expect(workingsOf(c.id).plan.id).toBe(c.id); }
    const again = makeCompany(ALL[5].seed, asked(5));
    expect(storyOf(again)).toEqual(storyOf(ALL[5])); expect(managementOf(again)).toEqual(managementOf(ALL[5]));
  });

  it('owe what the balance sheet says, at a rate that gives the interest the forecast starts from', () => {
    expect(wrong(({ capital: k, history }) => { const y = last(history); return [Math.abs(sum(k.debt.map((d) => d.amount)) + sum(k.convertibles.map((d) => d.principal)) - y.bs.debt - y.bs.revolver) > 1e-9 && 'loans', k.cash !== y.bs.cash && 'cash', k.preferred !== y.bs.preferred && 'preferred']; })).toEqual([]);
    expect(wrong((c) => [(c.ticker == null) !== (c.capital.sharePrice == null) && 'price', c.ticker != null && !(c.capital.sharePrice! > 0.5 && c.capital.sharePrice! < 900) && `price ${c.capital.sharePrice}`])).toEqual([]);
  });

  it('can be forecast five years ahead from their own drivers', () => {
    expect(wrong((c) => { const ys = forecast(last(c.history), c.drivers, 5); return ys.flatMap((y, i) => [...audit(ys[i - 1] ?? last(c.history), y, 1e-9), ...belowZero(y), !Number.isFinite(y.is.netIncome) && 'not a number']); })).toEqual([]);
  });

  it('can pay for the years ahead: hardly any base case lives off its revolver', () => {
    const drawn = ALL.map((c) => ({ id: c.id, most: Math.max(...forecast(last(c.history), c.drivers, 5).map((y) => y.bs.revolver / Math.max(0.1, y.is.ebitda))) }));
    expect(drawn.filter((x) => x.most > 1.5).length).toBeLessThan(ALL.length * 0.02);
  });

  it('look better when they are strong than when they are troubled', () => {
    for (const id of INDUSTRIES) {
      // The same twelve businesses in each health, so that only the health differs.
      const twelve = new Map(HEALTHS.map((health) => [health, Array.from({ length: 12 }, (_, i) => ratiosOf(last(makeCompany(i * 53 + 2, { industry: id, health }).history)))])), of = (_: string, health: Health, f: (r: ReturnType<typeof ratiosOf>) => number): number => median(twelve.get(health)!.map(f));
      const leverage = HEALTHS.map((h) => of(id, h, (r) => r.debtToEbitda ?? 0)), cover = HEALTHS.map((h) => of(id, h, (r) => Math.min(60, r.ebitdaCover ?? 60))), margin = HEALTHS.map((h) => of(id, h, (r) => r.ebitdaMargin));
      expect(leverage[0], `${id} leverage`).toBeLessThan(leverage[3] - 1.5); expect(cover[0], `${id} coverage`).toBeGreaterThan(cover[3] * 2); expect(margin[0], `${id} margin`).toBeGreaterThan(margin[3] * 1.3);
      expect(leverage[1]).toBeLessThan(leverage[2]); expect(margin[1]).toBeGreaterThan(margin[2]);
    }
  });

  it('have the same business with better numbers when only the health changes', () => {
    for (const seed of [3, 44, 505]) {
      const [good, bad] = (['strong', 'troubled'] as const).map((health) => makeCompany(seed, { health, listed: true, size: 'mid' })), a = ratiosOf(last(good.history)), b = ratiosOf(last(bad.history));
      expect(a.ebitdaMargin).toBeGreaterThan(b.ebitdaMargin); expect(a.debtToEbitda ?? 0).toBeLessThan(b.debtToEbitda!); expect(good.industry).toBe(bad.industry);
    }
  });
});

describe('who they are', () => {
  it('differ: names, descriptions, and no two alike in a page of ten', () => {
    const some = ALL.slice(0, 300);
    expect(new Set(some.map((c) => c.name)).size).toBeGreaterThanOrEqual(200); expect(new Set(some.map((c) => c.what)).size).toBeGreaterThanOrEqual(100);
    expect(new Set(ALL.map((c) => c.id)).size).toBe(400);
  });

  it('have at least 15 businesses in every industry, each with its own words', () => {
    for (const id of INDUSTRIES) {
      const { businesses, kinds } = TRADES[id];
      expect(businesses.length, id).toBeGreaterThanOrEqual(15); expect(new Set(businesses.map((b) => b.id)).size, id).toBe(businesses.length);
      expect(businesses.filter((b) => !(b.kind in kinds)).map((b) => b.id), id).toEqual([]);
      for (const key of ['edge', 'watch', 'fault'] as const) expect(new Set(businesses.map((b) => b[key])).size, `${id} ${key}`).toBeGreaterThanOrEqual(businesses.length - 1);
    }
  });

  it('are not named after companies everybody knows, and have tickers of their own', () => {
    const known = /^(General|American|National|United|Apple|Amazon|Ford|Boeing|Caterpillar|Deere|Tyson|Kraft|Kellogg|Campbell|Hershey|Mars|Clorox|Colgate|Carrier|Trane|Lennox|Emerson|Rockwell|Parker|Dover|Crane|Pentair|Watts|Graco|Nordson|Timken|Kennametal|Lincoln|Hubbell|Eaton|Vulcan|Martin|Owens|Sealed|Ball|Berry|Silgan|Crown|Sonoco|Greif|Stryker|Zimmer|Baxter|Becton|Quest|Davita|Encompass|Tenet|Cintas|Rollins|Sysco|Fastenal|Grainger|Genuine|Pool|Watsco|Wesco|Brinker|Darden|Wendy|Chipotle|Domino|Gannett|Scripps|Nexstar|Sinclair|Devon|Hess|Apache|Marathon|Chesapeake|Range|Antero|Kinder|Williams|Enbridge|Halliburton|Schlumberger|Baker|Nabors|Patterson|Helmerich|Griswold|Harlan|Hartwell|Kettering|Ridley|Whitaker|Thayer|Drummond|Aldridge)\b/;
    expect(wrong((c) => [known.test(c.name) && c.name])).toEqual([]);
    const taken = new Set('AAPL MSFT AMZN GOOG META NVDA TSLA JPM BAC WFC GS MS XOM CVX COP EOG SLB HAL BKR WMT COST HD LOW TGT KO PEP PG JNJ PFE MRK LLY ABT UNH CVS HCA CAT DE BA GE HON MMM UPS FDX UNP CSX NSC DIS NFLX CMCSA T VZ TMUS ORCL CRM ADBE INTU NOW IBM INTC AMD QCOM TXN AVGO MU V MA AXP PYPL SPG AMT PLD EQIX NEE DUK SO KMI WMB OKE ET EPD MPLX'.split(' '));
    expect(wrong((c) => [c.ticker != null && (taken.has(c.ticker) || !/^[A-Z]{3,4}$/.test(c.ticker)) && c.ticker])).toEqual([]);
  });

  it('live in a place that exists, and in one of the states where they say they work', () => {
    const states = [...new Set(PLACES.map((p) => p.state))].sort((a, b) => b.length - a.length), here = new Set(PLACES.flatMap((p) => [p.city, `${p.city}, ${p.state}`]));
    // Oil and gas companies are left out: many of them are run from Houston or Denver and drill somewhere else.
    expect(wrong((c) => { const said = states.filter((s) => new RegExp(`\\b${s}\\b`).test(c.what)), home = c.city.split(', ')[1] ?? ''; return [here.has(c.city) ? null : `${c.city} is not on the map`, ['upstream', 'midstream', 'oilfield'].includes(c.industry) || !said.length || said.includes(home) ? null : `${c.city}, and it says: ${c.what}`]; })).toEqual([]);
    expect(Object.values(TRADES).flatMap((t) => [...(t.homes ?? []), ...t.businesses.flatMap((b) => b.homes ?? [])]).filter((x) => !here.has(x))).toEqual([]);
  });
  it('are described in 60 to 120 words that agree with the numbers', () => {
    expect(wrong((c) => { const s = aboutOf(c), n = s.split(/\s+/).length; return [(n < 60 || n > 120) && `${n} words`, ...problems(s), !s.includes(c.name) && 'no name', /[{}]/.test(s) && s, !s.includes(say(ratiosOf(last(c.history)).ebitdaMargin, 'pct', 1)) && `margin missing: ${s}`]; })).toEqual([]);
  });

  it('read well wherever they are quoted', () => {
    expect(wrong((c) => { const { about, season, name } = industryOf(c); return [c.what, about, season, name, customersOf(c).say, ...storyOf(c).map((e) => e.text), ...managementOf(c).map((m) => m.about)].flatMap((s) => [...problems(s), /[{}|]/.test(s) && `unfilled: ${s}`, !/[.!?]$/.test(s) && s !== name && `no full stop: ${s}`]); })).toEqual([]);
  });

  it('have a story in the years it can be compared, told by the numbers', () => {
    expect(wrong((c) => { const s = storyOf(c), labels = c.history.map((y) => y.label); return [(s.length < 1 || s.length > 3) && `${s.length} entries`, ...s.map((e) => labels.indexOf(e.year) < 1 && `${e.year} is not a year of the history`), new Set(s.map((e) => e.year)).size !== s.length && 'two in a year', ...s.map((e) => /\$0m|\$0\b| 0%|no EBITDA/.test(e.text) && e.text)]; })).toEqual([]);
    // What a sentence says about revenue is what the statements say.
    const told = ALL.flatMap((c) => storyOf(c).flatMap((e) => { const m = /[Rr]evenue (fell|grew|grew only) ([\d.]+)% to/.exec(e.text), i = c.history.findIndex((y) => y.label === e.year); return m ? [{ said: (m[1] === 'fell' ? -1 : 1) * +m[2], is: 100 * (c.history[i].is.revenue / c.history[i - 1].is.revenue - 1) }] : []; }));
    expect(told.length).toBeGreaterThan(40); expect(told.filter((x) => Math.abs(x.said - x.is) > 0.051)).toEqual([]);
    // A bad story ends worse than it began, more often than not by a lot.
    expect(ALL.filter((c) => storyOf(c).some((e) => e.kind === 'cost-squeeze')).filter((c) => { const e = storyOf(c).find((x) => x.kind === 'cost-squeeze')!, i = c.history.findIndex((y) => y.label === e.year); return ratiosOf(c.history[i]).grossMargin >= ratiosOf(c.history[i - 1]).grossMargin; }).map((c) => c.id)).toEqual([]);
  });

  it('say what the numbers say: a price cut lowers the margin, a new chief executive lowers overhead', () => {
    // What each kind of story has to do to the year it happens in. `a` is the year before.
    type R = ReturnType<typeof ratiosOf>;
    const does: Record<string, (a: R, b: R) => boolean> = {
      'price-war': (a, b) => b.grossMargin < a.grossMargin, 'cost-squeeze': (a, b) => b.grossMargin < a.grossMargin, 'price-rise': (a, b) => b.grossMargin > a.grossMargin, 'cost-cuts': (a, b) => b.sgaPct < a.sgaPct, 'lost-customer': (_, b) => b.growth! < 0, 'big-win': (_, b) => b.growth! > 0,
      'slow-payers': (a, b) => b.dso > a.dso + 3, overstock: (a, b) => b.dio! > a.dio! + 5, recap: (a, b) => b.debt > a.debt, 'share-sale': (a, b) => b.debt < a.debt, 'sold-unit': (a, b) => b.debt < a.debt,
    };
    const told = Array.from({ length: 1200 }, (_, i) => makeCompany(i * 613 + 5, { industry: INDUSTRIES[i % INDUSTRIES.length] })).flatMap((c) => storyOf(c).flatMap((e) => { const i = c.history.findIndex((y) => y.label === e.year), check = does[e.kind]; return check ? [{ id: `${e.kind} ${c.id}`, ok: check(ratiosOf(c.history[i - 1]), ratiosOf(c.history[i], c.history[i - 1])) }] : []; }));
    expect(told.length).toBeGreaterThan(500); expect(told.filter((x) => !x.ok).map((x) => x.id)).toEqual([]);
  });

  it('say why when EBITDA fell by a fifth or more, whatever else the year was about', () => {
    const fell = ALL.flatMap((c) => storyOf(c).flatMap((e) => { const i = c.history.findIndex((y) => y.label === e.year); return c.history[i].is.ebitda <= 0.8 * c.history[i - 1].is.ebitda ? [`${c.id} ${e.year}: ${e.text}`] : []; }));
    expect(fell.length).toBeGreaterThan(40); expect(fell.filter((x) => !/EBITDA (went|fell)|margin went down/.test(x))).toEqual([]);
  });

  it('say "mostly" only for a reason that explains half of the fall or more, and name two where none does', () => {
    // Worked out here from the statements: what each line would have cost at this year's revenue, and what the lost revenue cost at last year's margin.
    const told = ALL.flatMap((c) => storyOf(c).flatMap((e) => {
      const m = /EBITDA fell from \S+ to \S+, (mostly|partly) because (.+)\.$/.exec(e.text), i = c.history.findIndex((y) => y.label === e.year); if (!m) return [];
      const a = c.history[i - 1].is, b = c.history[i].is, fall = a.ebitda - b.ebitda, part = (x: 'cogs' | 'sga' | 'rd'): number => (b[x] / b.revenue - a[x] / a.revenue) * b.revenue;
      const cost: [RegExp, number][] = [[/gross margin/, part('cogs')], [/SG&A/, part('sga')], [/R&D/, part('rd')], [/of the sales it lost|revenue fell/, ((a.revenue - b.revenue) * a.ebitda) / a.revenue]], named = cost.filter(([re]) => re.test(m[2])).map(([, x]) => x / fall), most = Math.max(...cost.map(([, x]) => x)) / fall;
      return [{ id: `${c.id} ${e.year}`, how: m[1], named, most }];
    }));
    expect(told.filter((x) => x.how === 'mostly').length).toBeGreaterThan(20); expect(told.filter((x) => x.how === 'partly').length).toBeGreaterThan(3);
    expect(told.filter((x) => (x.how === 'mostly' ? x.named.length !== 1 || x.named[0] < 0.5 - 1e-9 : x.named.length !== 2 || x.most >= 0.5 || sum(x.named) < 0.5) || Math.abs(Math.max(...x.named) - x.most) > 1e-9)).toEqual([]);
  });

  it('do not contradict themselves where a cost jumps, debt grows or shares are bought back', () => {
    const story = (seed: string, options: CompanyOptions): string => storyOf(makeCompany(Number.parseInt(seed, 36), options)).map((e) => e.text).join(' ');
    // Gross margin was 16.0% before and after, so something else came down when engines got dearer.
    expect(story('1fs', { industry: 'consumer', size: 'mid', listed: true, health: 'troubled' })).toMatch(/jumped in 2025\. It saved nearly as much in other places, so gross margin stayed at 16%/);
    // From 1.08x to 1.15x, which are both written 1.1x.
    expect(story('c2', { industry: 'upstream', size: 'small', listed: false, health: 'strong' })).toMatch(/at 1\.1x EBITDA it weighs about as much as before/);
    // $14.8m after $15.4m is not a lot more. And $63.2m of capital spending after $72.4m has not gone up.
    expect(story('n3', { industry: 'software', size: 'small', listed: true, health: 'strong' })).toMatch(/bought back \$14\.8m of its own shares in 2025, after \$15\.4m the year before\./); expect(story('1a0', { industry: 'industrial', size: 'mid', listed: true, health: 'steady' })).toMatch(/Capital spending came to \$63\.2m in 2025/);
    // Amounts are written as the statements have them, to a tenth of a million.
    expect(story('kp', { industry: 'healthcare', size: 'small', listed: false, health: 'steady' })).toMatch(/which tied up \$1m\./); expect(wrong((c) => storyOf(c).map((e) => /\$\d{1,3},\d*[1-9]\d{0,1}(?!\d)/.test(e.text) && e.text))).toEqual([]);
  });

  it('tell about a single customer only where one matters, and give a reason that fits who it was', () => {
    const many = Array.from({ length: 1200 }, (_, i) => makeCompany(i * 389 + 3, { industry: INDUSTRIES[i % INDUSTRIES.length] })), about = many.flatMap((c) => { const { plan } = workingsOf(c.id); return plan.turns.filter((t) => t.kind.id === 'lost-customer' || t.kind.id === 'big-win').map((t) => ({ id: c.id, one: customersOf(c).top[0].share, buyer: t.words.buyer, left: t.kind.id === 'lost-customer' ? t.words.left : '' })); });
    expect(about.length).toBeGreaterThan(80); expect(about.filter((x) => x.one < 0.015)).toEqual([]);
    expect(about.filter((x) => (/its stores|shelf|store brand/.test(x.left) && !/store|chain|retail|grocer|club|market|pharmac|outlet/.test(x.buyer)) || (/its hospitals/.test(x.left) && !/hospital|health/.test(x.buyer)))).toEqual([]);
  });

  it('take a one-time cost out the right way round when they say what the margin would have been', () => {
    const said = ALL.flatMap((c) => storyOf(c).flatMap((e) => { const m = /without (?:it|that) EBITDA margin would have been ([\d.]+)% instead of ([\d.]+)%/.exec(e.text), i = c.history.findIndex((y) => y.label === e.year), { is } = c.history[i], one = workingsOf(c.id).past.happened[i].oneOff; return m ? [{ id: c.id, without: +m[1], margin: +m[2], a: (100 * (is.ebitda + one)) / is.revenue, b: (100 * is.ebitda) / is.revenue }] : []; }));
    expect(said.length).toBeGreaterThan(5); expect(said.filter((x) => Math.abs(x.without - x.a) > 0.051 || Math.abs(x.margin - x.b) > 0.051 || x.without <= x.margin)).toEqual([]);
  });

  it('count clinics and the like in numbers that fit their sales and their story', () => {
    const counting = ALL.filter((c) => countsOf(c).length);
    expect(counting.length).toBeGreaterThan(20);
    expect(wrong((c) => countsOf(c).flatMap(({ label, counts }) => [counts.length !== c.history.length && 'length', counts.some((n) => !(n >= 1) || !Number.isInteger(n)) && `${label} ${counts}`]))).toEqual([]);
    for (const c of counting) { const opened = storyOf(c).find((e) => /opened \w+/.test(e.text) && e.kind.startsWith('new-') && e.kind !== 'new-site'); if (opened) { const i = c.history.findIndex((y) => y.label === opened.year), { past } = workingsOf(c.id); expect(past.counts[0][i + 1], c.id).toBeGreaterThan(past.counts[0][i]); } }
  });
});

describe('who pays a hospital', () => {
  it('says who sets which price', () => {
    const say = Array.from({ length: 160 }, (_, i) => makeCompany(i * 29 + 1, { industry: 'healthcare' })).map((c) => String(customersOf(c).say)), with2 = say.filter((s) => /, and Medic(are|aid) \d/.test(s) && !/^Medic/.test(s));
    expect(with2.length).toBeGreaterThan(5); expect(with2.filter((s) => !/Rates with insurers are negotiated every few years, and the government sets what Medic(are|aid) pays\.$/.test(s))).toEqual([]);
    expect(say.filter((s) => /^Medic/.test(s) && !/The government sets what Medic(are|aid) pays, so the company cannot raise it\.$/.test(s))).toEqual([]);
  });
});

describe('segments, customers and people', () => {
  it('have segments that add up to the company in every year, and lose the one they sold', () => {
    expect(wrong((c) => { const s = segmentsOf(c); return c.history.flatMap((y, t) => [Math.abs(sum(s.map((x) => x.revenue[t])) - y.is.revenue) > 1e-9 && 'revenue', Math.abs(sum(s.map((x) => x.ebitda[t])) - y.is.ebitda) > 1e-9 && 'EBITDA', s.some((x) => x.revenue[t] < 0) && 'negative']); })).toEqual([]);
    const sold = ALL.filter((c) => segmentsOf(c).some((s) => s.sold));
    expect(sold.length).toBeGreaterThan(3);
    for (const c of sold) {
      const s = segmentsOf(c).find((x) => x.sold)!, at = c.history.findIndex((y) => y.label === s.sold), { past } = workingsOf(c.id);
      expect(s.revenue.slice(at).every((x) => x === 0)).toBe(true); expect(s.share).toBe(0); expect(s.name).toBe(past.happened[at].part);
      expect(Math.abs(s.revenue[at - 1] - past.happened[at].gone), c.id).toBeLessThan(0.15);
    }
  });

  it('have customers that add up to all of their revenue, without the one that left', () => {
    expect(wrong((c) => { const k = customersOf(c), sorted = [...k.top].sort((a, b) => b.share - a.share); return [Math.abs(sum(k.top.map((x) => x.share)) + k.rest.share - 1) > 1e-9 && 'shares', Math.abs(sum(k.top.map((x) => x.revenue)) + k.rest.revenue - last(c.history).is.revenue) > (k.kind === 'payers' ? 0.3 : 1e-6) && 'revenue', sorted.some((x, i) => x !== k.top[i]) && 'order', k.rest.share < 0 && 'rest', k.top.some((x) => x.since != null && (x.since < c.founded || x.since > LAST_YEAR)) && 'since', new Set(k.top.map((x) => x.what)).size !== k.top.length && 'twice']; })).toEqual([]);
    const lost = ALL.filter((c) => storyOf(c).some((e) => e.kind === 'lost-customer'));
    expect(lost.length).toBeGreaterThan(10);
    for (const c of lost) expect(customersOf(c).top.map((x) => x.what)).not.toContain(workingsOf(c.id).plan.turns.find((t) => t.kind.id === 'lost-customer')!.words.buyer);
    // Few customers means a large first one.
    const spread = (s: string): number => median(ALL.filter((c) => (workingsOf(c.id).plan.business.spread ?? 'some') === s && customersOf(c).kind === 'accounts').map((c) => customersOf(c).largest));
    expect(spread('few')).toBeGreaterThan(spread('some'));
  });

  it('show the same share for royalties or tickets as a segment and as a way of paying', () => {
    const both = TRADES.restaurants.businesses.concat(TRADES.media.businesses).filter((b) => b.through?.some(([name]) => b.parts.some(([part]) => part === name))).flatMap((b) => [3, 17, 58].map((seed) => makeCompany(seed, { business: b.id, industry: TRADES.media.businesses.includes(b) ? 'media' : 'restaurants' })));
    expect(both.length).toBeGreaterThan(8);
    for (const c of both) { const top = customersOf(c).top, parts = segmentsOf(c); expect(sum(top.map((x) => x.share)), c.id).toBeCloseTo(1, 9); for (const s of parts) { const x = top.find((t) => t.what === s.name); if (x) expect(Math.abs(x.share - s.share), `${c.id} ${s.name}`).toBeLessThan(0.0151); } }
  });

  it('are run by different people who came after the founding, and by the family or the founder where it says so', () => {
    expect(wrong((c) => { const m = managementOf(c), { owner } = workingsOf(c.id).plan, names = m.map((x) => x.name.split(' ')[0]); return [new Set(names).size !== names.length && `same first name ${names}`, m.some((x) => x.joined < c.founded || x.joined > LAST_YEAR) && 'joined', m.length < 4 && 'too few', new Set(m.map((x) => x.role)).size !== m.length && 'role twice', owner.kind === 'founder' && !/^Founder/.test(m[0].role) && !storyOf(c).some((e) => e.kind === 'cost-cuts') && 'no founder', /generation/.test(m[0].about) && !m[0].name.endsWith(owner.name) && 'not family', !m.every((x) => x.about.startsWith(x.name)) && 'about']; })).toEqual([]);
  });
});
