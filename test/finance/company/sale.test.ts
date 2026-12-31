/** Everything a deal needs from a company: owners, peers, past deals, the years ahead, the EBITDA that holds up, what it is worth, and who could pay it. */
import { describe, expect, it, vi } from 'vitest';
import { last, mean, median, roundTo, sum } from '~/core/num';
import { addDays, daysBetween, noon } from '~/core/time';
import { buyersOf, buyoutOf, earningsOf, forecastOf, fundPays, makeCompany, offerAt, ownerOf, pastDealsOf, peersOf, storyOf, tradingOf, usualEbitda, worthOf, type CompanyOptions, type Health, type Size } from '~/finance/company';
import { workingsOf } from '~/finance/company/make';
import { INDUSTRIES } from '~/finance/company/trades';
import { forecast, ratiosOf } from '~/finance/forecast';
import { runLbo, solveEntry } from '~/finance/lbo';
import { audit } from '~/finance/statements';
import type { Company } from '~/finance/types';
import { problems } from '../../helpers/text';

// Hundreds of whole companies take a while on a busy machine.
vi.setConfig({ testTimeout: 120_000 });

const HEALTHS: readonly Health[] = ['strong', 'steady', 'stretched', 'troubled'], SIZES: readonly Size[] = ['small', 'mid', 'large'];
const asked = (i: number): CompanyOptions => { const n = INDUSTRIES.length, k = Math.floor(i / n) + (i % 2) * 5; return { industry: INDUSTRIES[i % n], health: HEALTHS[k % 4], size: SIZES[(k + Math.floor(k / 4)) % 3], listed: (k + Math.floor(k / 3)) % 2 === 1 }; };
const SOME: readonly Company[] = Array.from({ length: 88 }, (_, i) => makeCompany(i * 104_729 + 5, asked(i)));
const wrong = (check: (c: Company) => (string | false | null | undefined)[], of = SOME): string[] => of.flatMap((c) => check(c).filter((x) => !!x).map((x) => `${c.id}: ${x}`)).slice(0, 12);
const reads = (...all: readonly (string | null)[]): string[] => all.filter((s): s is string => s != null).flatMap((s) => [...problems(s), ...(/[{}|]/.test(s) ? [`unfilled: ${s}`] : []), ...(/[.!?]$/.test(s) ? [] : [`no full stop: ${s}`])]);
/** How closely two lists move together, from -1 to 1. */
function correlation(xs: readonly number[], ys: readonly number[]): number {
  const mx = mean(xs), my = mean(ys), dx = xs.map((x) => x - mx), dy = ys.map((y) => y - my);
  return sum(dx.map((x, i) => x * dy[i])) / Math.sqrt(sum(dx.map((x) => x * x)) * sum(dy.map((y) => y * y)));
}

describe('what a listed company trades at', () => {
  it('is worked out the way it is taught: diluted shares, plus claims, less cash', () => {
    for (const c of SOME.filter((x) => x.ticker).slice(0, 30)) {
      const t = tradingOf(c)!, k = c.capital, p = k.sharePrice!, options = sum(k.options.map((o) => Math.max(0, o.count - (o.count * o.strike) / p))), turned = k.convertibles.filter((x) => x.conversionPrice < p), stays = k.convertibles.filter((x) => x.conversionPrice >= p);
      const shares = k.basicShares + k.rsus + options + sum(turned.map((x) => x.principal / x.conversionPrice)), ev = shares * p + sum(k.debt.map((d) => d.amount)) + sum(stays.map((x) => x.principal)) + k.preferred + k.nci - k.cash - k.investments;
      expect(t.shares, c.id).toBeCloseTo(shares, 8); expect(t.ev, c.id).toBeCloseTo(ev, 6); expect(t.evEbitda).toBeCloseTo(ev / (last(c.history).is.ebitda + t.oneTime), 8);
      // Going from the enterprise value back to a price lands where it started.
      const back = offerAt(c, t.ev); expect(back.perShare).toBeCloseTo(p, 1); expect(Math.abs(back.premium!)).toBeLessThan(0.01);
    }
    expect(tradingOf(SOME.find((c) => !c.ticker)!)).toBeNull();
  });
});

describe('peers', () => {
  const sets = SOME.map((c) => ({ c, peers: peersOf(c, 7) }));

  it('earn higher multiples when they grow faster and keep more', () => {
    const rs = sets.map(({ peers }) => { const good = peers.filter((p) => p.belongs); return correlation(good.map((p) => p.growth + p.margin), good.map((p) => p.evEbitda)); });
    expect(mean(rs)).toBeGreaterThan(0.55); expect(rs.filter((r) => r > 0).length / rs.length).toBeGreaterThan(0.9);
    // Pooled by industry, so that one odd set cannot hide: growth and margin each count by themselves.
    const all = sets.flatMap(({ peers }) => peers.filter((p) => p.belongs));
    for (const id of INDUSTRIES) { const mine = all.filter((p) => p.company.industry === id); expect(correlation(mine.map((p) => p.growth + p.margin), mine.map((p) => Math.log(p.evEbitda))), id).toBeGreaterThan(0.4); }
  });

  it('are listed companies with different names, in the same industry, and one or two of them do not belong', () => {
    expect(wrong((c) => { const peers = sets.find((s) => s.c === c)!.peers, good = peers.filter((p) => p.belongs), odd = peers.length - good.length, names = [c, ...peers.map((p) => p.company)].map((x) => x.name.split(' ')[0]); return [good.length !== 7 && `${good.length} peers`, (odd < 1 || odd > 2) && `${odd} that do not belong`, new Set(names).size !== names.length && `names ${names}`, peers.some((p) => !p.company.ticker || p.company.industry !== c.industry) && 'not a peer', new Set(peers.map((p) => p.company.ticker)).size !== peers.length && 'ticker']; })).toEqual([]);
    const spread = sets.map(({ peers }) => { const xs = peers.filter((p) => p.belongs).map((p) => p.revenue); return Math.max(...xs) / Math.min(...xs); });
    expect(median(spread)).toBeGreaterThan(3);
  });

  it('are held to the same limits of size and debt, all of them', () => {
    for (const { c, peers } of sets) for (const p of peers.filter((x) => x.belongs)) { const r = p.revenue / last(c.history).is.revenue; expect(Math.max(r, 1 / r), `${c.id} ${p.company.name}`).toBeLessThan(8); expect(roundTo(p.debtToEbitda, 1), `${c.id} ${p.company.name}`).toBeLessThan(5); }
    // Two that are near the top of their industry, where few others come close.
    for (const [industry, health] of [['media', 'strong'], ['industrial', 'steady']] as const) for (let seed = 1; seed <= 12; seed++) { const c = makeCompany(seed * 7919, { industry, health, size: 'large' }); expect(peersOf(c).filter((p) => p.belongs).length, c.id).toBe(6); }
  });

  it('never leave out a company for its line of work while another in that line stays, or one further away', () => {
    const gross = (c: Company): number => ratiosOf(last(c.history)).grossMargin, kind = (c: Company): string => workingsOf(c.id).plan.business.kind;
    const lists = Array.from({ length: 198 }, (_, i) => makeCompany(i * 31 + 7, { industry: INDUSTRIES[i % INDUSTRIES.length], listed: false, size: SIZES[i % 2] })).map((c) => ({ c, peers: peersOf(c) })), out = lists.flatMap(({ c, peers }) => peers.filter((p) => /runs a different business/.test(String(p.why))).map((p) => ({ c, p, kept: peers.filter((x) => x.belongs) })));
    expect(out.length).toBeGreaterThan(50); expect(out.filter(({ p, kept }) => kept.some((x) => kind(x.company) === kind(p.company))).map(({ c }) => c.id)).toEqual([]);
    expect(out.filter(({ c, p, kept }) => /Its gross margin is/.test(String(p.why)) && kept.some((x) => Math.abs(gross(x.company) - gross(c)) >= Math.abs(gross(p.company) - gross(c)))).map(({ c }) => c.id)).toEqual([]);
    // There is still something to leave out on every list.
    expect(lists.filter(({ peers }) => peers.every((p) => p.belongs)).map(({ c }) => c.id)).toEqual([]);
  });

  it('come with a reason that the numbers bear out', () => {
    expect(wrong((c) => sets.find((s) => s.c === c)!.peers.flatMap((p) => reads(p.why, `${p.company.name} ${p.does}.`)))).toEqual([]);
    // Better and worse are said of the ones that belong only when both growth and margin are, as the page shows them. What reads the same is the same.
    const shown = (x: number): number => roundTo(x * 100, 1), ORDER = ['small', 'mid', 'large'], ends: Record<string, number> = {};
    for (const { c, peers } of sets) {
      const growth = shown(mean(c.drivers.growth.slice(0, 3))), margin = shown(usualEbitda(c).ebitda / last(c.history).is.revenue), mine = roundTo(worthOf(c).multiple, 1), plan = workingsOf(c.id).plan;
      for (const p of peers.filter((x) => x.belongs)) {
        const g = shown(p.growth), m = shown(p.margin), at = roundTo(p.evEbitda, 1), other = workingsOf(p.company.id).plan, end = /good place to start|usually trade below|on the low side|It trades at/.exec(p.why)![0]; ends[end] = (ends[end] ?? 0) + 1;
        if (end === 'good place to start') { expect(Math.abs(g - growth), p.why).toBeLessThanOrEqual(0.6); expect(Math.abs(m - margin), p.why).toBeLessThanOrEqual(1.1); continue; }
        if (/are better than here/.test(p.why)) expect(g > growth && m > margin, p.why).toBe(true);
        else if (/are below what/.test(p.why)) expect(g < growth && m < margin, p.why).toBe(true);
        else { const [, how, much] = /It grows (faster|more slowly|as fast) and keeps (more|less|as much) of each dollar/.exec(p.why)!; expect([Math.sign(g - growth), Math.sign(m - margin)], p.why).toEqual([{ faster: 1, 'more slowly': -1, 'as fast': 0 }[how], { more: 1, less: -1, 'as much': 0 }[much]]); }
        // High and low are said against what the company itself is worth, which is on the next page.
        if (end === 'on the low side') expect(at, p.why).toBeLessThan(mine); else if (end === 'usually trade below') expect(at, p.why).toBeGreaterThan(mine);
        if (/It is larger, and size/.test(p.why)) expect(ORDER.indexOf(other.size), p.why).toBeGreaterThan(ORDER.indexOf(plan.size)); if (/It is smaller, and that/.test(p.why)) expect(ORDER.indexOf(other.size), p.why).toBeLessThan(ORDER.indexOf(plan.size));
        if (/Buyers pay more for/.test(p.why)) expect(other.business.worth ?? 1, p.why).toBeGreaterThan(plan.business.worth ?? 1); if (/Buyers pay less for/.test(p.why)) expect(other.business.worth ?? 1, p.why).toBeLessThan(plan.business.worth ?? 1);
      }
    }
    expect(Object.keys(ends).length).toBe(4); for (const n of Object.values(ends)) expect(n).toBeGreaterThan(5);
    const odd = sets.flatMap(({ c, peers }) => peers.filter((p) => !p.belongs).map((p) => ({ c, p })));
    for (const { c, p } of odd) {
      if (/agreed to be bought/.test(p.why)) expect(p.price).toBeGreaterThan(p.company.capital.sharePrice! * 1.2);
      else if (/ times (what this company has|as much)/.test(p.why)) { const r = p.revenue / last(c.history).is.revenue; expect(Math.max(r, 1 / r)).toBeGreaterThanOrEqual(8); }
      else if (/lenders/.test(p.why)) expect(p.debtToEbitda).toBeGreaterThanOrEqual(5);
      else expect(workingsOf(p.company.id).plan.business.kind).not.toBe(workingsOf(c.id).plan.business.kind);
    }
    expect(new Set(odd.map(({ p }) => p.why.slice(0, 12))).size).toBeGreaterThanOrEqual(4);
  });
});

describe('past deals', () => {
  it('are dated from the day they are asked for, on working days, the latest first', () => {
    for (const c of SOME.slice(0, 40)) {
      for (const day of [undefined, '2027-09-07']) {
        const deals = pastDealsOf(c, 6, day), from = day ?? '2027-04-14';
        expect(deals.length, c.id).toBe(6); expect(deals.map((d) => d.date)).toEqual([...deals.map((d) => d.date)].sort().reverse());
        for (const d of deals) { const age = daysBetween(d.date, from); expect(age).toBeGreaterThan(20); expect(age).toBeLessThan(5.3 * 365); expect([0, 6]).not.toContain(noon(d.date).getDay()); expect(d.date).not.toMatch(/-12-25|-01-01/); }
      }
    }
    const c = SOME[0]; expect(pastDealsOf(c, 5, '2027-06-01').map((d) => d.date)).not.toEqual(pastDealsOf(c, 5, addDays('2027-06-01', 200)).map((d) => d.date));
  });

  it('have multiples that follow from the price, premiums on listed targets only, and more paid for better businesses', () => {
    const all = SOME.map((c) => ({ c, deals: pastDealsOf(c, 6) })), deals = all.flatMap(({ c, deals: ds }) => ds.map((d) => ({ c, d })));
    for (const { d } of deals) {
      expect(d.evEbitda).toBeCloseTo(d.ev / d.ebitda, 9); expect(d.evRevenue).toBeCloseTo(d.ev / d.revenue, 9); expect(d.target).not.toBe(d.buyer);
      if (d.offer) { expect(d.offer.premium).toBeCloseTo(d.offer.perShare / d.offer.before - 1, 9); expect(d.offer.premium).toBeGreaterThan(0.08); expect(d.offer.premium).toBeLessThan(0.7); }
      if (d.buyerKind === 'financial') expect(d.paidIn).toBe('cash');
    }
    expect(deals.filter(({ d }) => d.offer).length).toBeGreaterThan(70); expect(deals.filter(({ d }) => !d.offer).length).toBeGreaterThan(70);
    expect(median(deals.filter(({ d }) => d.offer).map(({ d }) => d.offer!.premium))).toBeGreaterThan(0.2);
    for (const id of INDUSTRIES) { const mine = deals.filter(({ c }) => c.industry === id).map(({ d }) => d); expect(correlation(mine.map((d) => d.growth + d.margin), mine.map((d) => Math.log(d.evEbitda))), id).toBeGreaterThan(0.45); }
    expect(wrong((c) => { const ds = all.find((x) => x.c === c)!.deals; return [new Set(ds.flatMap((x) => [x.target, x.buyer])).size !== 12 && 'the same name twice', ...ds.flatMap((d) => [...reads(d.say, d.careful, `${d.target} ${d.does}.`), !d.say.includes(d.buyer) && 'no buyer'])]; })).toEqual([]);
  });
});

describe('the years ahead', () => {
  it('tie in every case, and the base case is the drivers as they are', () => {
    expect(wrong((c) => (['management', 'base', 'downside'] as const).flatMap((k) => { const { years } = forecastOf(c, 5, k); return years.flatMap((y, i) => audit(years[i - 1] ?? last(c.history), y, 1e-9)); }))).toEqual([]);
    for (const c of SOME.slice(0, 20)) { const f = forecastOf(c, 5); expect(f.years).toEqual(forecast(last(c.history), c.drivers, 5)); expect(f.differs).toEqual([]); expect(forecastOf(c, 3, 'management').years.length).toBe(3); }
  });

  it('have management above the base case every year and the downside below it, and say by how much and why', () => {
    expect(wrong((c) => {
      const base = forecastOf(c, 5), up = forecastOf(c, 5, 'management'), down = forecastOf(c, 5, 'downside'), gap = (a: typeof base): number => last(a.years).is.ebitda - last(base.years).is.ebitda, cash = (a: typeof base): number => sum(a.years.map((y) => y.cf.cfo + y.cf.capex));
      return [
        up.years.some((y, i) => y.is.ebitda <= base.years[i].is.ebitda || y.is.revenue <= base.years[i].is.revenue) && 'management is not hopeful', down.years.some((y, i) => y.is.ebitda >= base.years[i].is.ebitda) && 'the downside is not worse',
        Math.abs(sum(up.differs.map((d) => d.ebitda)) - gap(up)) > 1e-6 && 'management does not add up', Math.abs(sum(down.differs.map((d) => d.ebitda)) - gap(down)) > 1e-6 && 'the downside does not add up', Math.abs(sum(up.differs.map((d) => d.cash)) - cash(up) + cash(base)) > 1e-6 && 'cash does not add up',
        !up.differs.some((d) => d.id === 'growth') && 'no growth', up.differs.length < 2 && 'only one hope', gap(up) / last(base.years).is.ebitda > 1.2 && `far too hopeful: ${gap(up)}`, ...reads(up.say, down.say, base.say, ...up.differs.map((d) => d.say), ...down.differs.map((d) => d.say)),
      ];
    })).toEqual([]);
  });

  it('say in the downside what the second year does', () => {
    // A company that shrinks anyway goes on shrinking after the bad year.
    const many = Array.from({ length: 132 }, (_, i) => makeCompany(i * 57 + 3, { industry: INDUSTRIES[i % INDUSTRIES.length], health: HEALTHS[i % 4] })), said = many.flatMap((c) => { const f = forecastOf(c, 5, 'downside'), text = String(f.differs.find((d) => d.id === 'growth')!.say), m = /another ([\d.]+)% in the second|(stays flat) in the second/.exec(text); return m ? [{ id: c.id, says: m[2] ? 0 : +m[1], is: 100 * (1 - f.years[1].is.revenue / f.years[0].is.revenue) }] : []; });
    expect(said.filter((x) => x.says === 0).length).toBeGreaterThan(20); expect(said.filter((x) => x.says > 0).length).toBeGreaterThan(5); expect(said.filter((x) => Math.abs(x.says - x.is) > 0.051)).toEqual([]);
    // One year ahead has no second.
    expect(many.filter((c) => /second/.test(String(forecastOf(c, 1, 'downside').differs[0].say).split('. ')[0]))).toEqual([]);
  });

  it('hurt more in the downside when there is more debt', () => {
    const worst = (h: Health): number => median(SOME.filter((c) => workingsOf(c.id).plan.health === h).map((c) => Math.max(...forecastOf(c, 5, 'downside').years.map((y) => ratiosOf(y).debtToEbitda ?? 40))));
    expect(worst('strong')).toBeLessThan(worst('steady')); expect(worst('steady')).toBeLessThan(worst('stretched')); expect(worst('stretched')).toBeLessThan(worst('troubled'));
  });
});

describe('the EBITDA that holds up', () => {
  it('takes a small lawyers’ bill for the usual one, and splits a larger one', () => {
    // Half of it, rounded down to a tenth: nothing of $0.1m, and $0.2m of $0.5m.
    const bills = Array.from({ length: 240 }, (_, i) => earningsOf(makeCompany(i * 17 + 3, { industry: INDUSTRIES[i % INDUSTRIES.length], size: SIZES[i % 2] })).addBacks.find((x) => x.what === 'Lawyers and advisers')).filter((x) => x != null);
    expect(bills.filter((x) => x.accepted === 0).length).toBeGreaterThan(2); expect(bills.filter((x) => (x.accepted === 0) !== (x.amount < 0.2) || Math.abs(x.accepted - Math.floor(x.amount * 5 + 1e-9) / 10) > 1e-9 || (x.accepted === 0) === /Part of it was for this sale/.test(String(x.why)))).toEqual([]);
  });

  it('goes from the books to the seller’s number and back to what a buyer accepts', () => {
    expect(wrong((c) => { const e = earningsOf(c); return [e.reported !== last(c.history).is.ebitda && 'reported', Math.abs(e.reported + sum(e.addBacks.map((x) => x.amount)) - e.sellers) > 1e-9 && 'seller', Math.abs(e.reported + sum(e.addBacks.map((x) => x.accepted)) - e.buyers) > 1e-9 && 'buyer', !(e.sellers > e.buyers && e.buyers >= e.reported) && 'order', e.addBacks.some((x) => x.accepted > x.amount || x.amount <= 0) && 'accepted', e.sellers - (e.addBacks.find((x) => /^Stock/.test(x.what))?.amount ?? 0) > usualEbitda(c).ebitda * 1.75 && `too much: ${e.reported} to ${e.sellers}`, new Set(e.addBacks.map((x) => x.what)).size !== e.addBacks.length && 'twice', ...reads(e.say, ...e.addBacks.map((x) => x.why))]; })).toEqual([]);
    // A careful buyer counts stock pay as pay, and pays nothing for plans.
    for (const c of SOME) for (const x of earningsOf(c).addBacks) if (/^(Stock|Savings|Recruiting)/.test(x.what)) expect(x.accepted, `${c.id} ${x.what}`).toBe(0);
    // The one-time cost in the story is the one that is added back.
    const billed = Array.from({ length: 120 }, (_, i) => makeCompany(i * 31 + 9, { health: 'steady' })).filter((c) => usualEbitda(c).oneTime > 0); expect(billed.length).toBeGreaterThan(3);
    for (const c of billed) expect(earningsOf(c).addBacks[0]).toMatchObject({ amount: usualEbitda(c).oneTime, accepted: usualEbitda(c).oneTime });
  });
});

describe('owners', () => {
  it('do not wait for a chief executive to retire who has only just come', () => {
    const fresh = Array.from({ length: 1500 }, (_, i) => makeCompany(i * 53 + 1, { industry: INDUSTRIES[i % INDUSTRIES.length], listed: true })).filter((c) => storyOf(c).some((e) => e.kind === 'cost-cuts'));
    expect(fresh.length).toBeGreaterThan(30); expect(fresh.filter((c) => /plans to retire/.test(ownerOf(c).why)).map((c) => c.id)).toEqual([]);
  });

  it('talk about lenders and debt only where there is some', () => {
    const weak = Array.from({ length: 900 }, (_, i) => makeCompany(i * 41 + 13, { industry: INDUSTRIES[i % INDUSTRIES.length], health: i % 2 ? 'troubled' : 'stretched', size: SIZES[i % 3], listed: i % 5 === 0 })), low = weak.filter((c) => (ratiosOf(last(c.history)).debtToEbitda ?? 0) < 2.5);
    expect(low.length).toBeGreaterThan(5); expect(low.map((c) => String(ownerOf(c).why)).filter((w) => /[Dd]ebt|bank|lenders|more money/.test(w))).toEqual([]); expect(low.flatMap((c) => reads(ownerOf(c).why))).toEqual([]);
    expect(weak.filter((c) => /lenders have asked/.test(String(ownerOf(c).why))).length).toBeGreaterThan(100);
  });

  it('own all of it between them, and have a reason that fits', () => {
    expect(wrong((c) => { const o = ownerOf(c), p = workingsOf(c.id).plan; return [Math.abs(sum(o.holders.map((h) => h.share)) - 1) > 1e-9 && 'shares', o.kind !== p.owner.kind && 'kind', (c.ticker != null) !== (o.kind === 'public') && 'listed', o.kind === 'sponsor' && !o.say.includes(p.owner.name) && 'fund', o.holders.some((h, i) => i && h.share > o.holders[i - 1].share) && 'order', p.health === 'strong' && /lenders/.test(o.why) && 'strong company pressed by lenders', ...reads(o.say, o.why, o.wants)]; })).toEqual([]);
    expect(new Set(SOME.map((c) => ownerOf(c).mood)).size).toBe(3);
  });
});

describe('what it is worth, and to whom', () => {
  it('says that two chains compete only when they can have a town in common', () => {
    const named = (x: string): string[] => x.split(/, and |, | and /), chains = Array.from({ length: 120 }, (_, i) => makeCompany(i * 211 + 9, { industry: i % 2 ? 'restaurants' : 'healthcare', size: i % 3 ? 'large' : 'mid', health: HEALTHS[i % 4], listed: i % 5 === 0 }));
    const said = chains.flatMap((c) => { const mine = workingsOf(c.id).plan.area; return buyersOf(c).filter((b) => b.kind === 'strategic').map((b) => ({ id: c.id, b, meet: /\bstates\b/.test(mine + workingsOf(b.company!.id).plan.area) || named(mine).some((x) => named(workingsOf(b.company!.id).plan.area).includes(x)) })); });
    const rivals = said.filter((x) => /same places/.test(x.b.worry)), away = said.filter((x) => /in other states/.test(x.b.why));
    expect(rivals.length).toBeGreaterThan(3); expect(away.length).toBeGreaterThan(3); expect(rivals.filter((x) => !x.meet).map((x) => x.id)).toEqual([]); expect(away.filter((x) => x.meet).map((x) => x.id)).toEqual([]);
  });

  it('gives ranges the right way round, in words that can be read out', () => {
    expect(wrong((c) => { const w = worthOf(c); return [w.ways.some((x) => !(x.low > 0 && x.high >= x.low)) && `range ${JSON.stringify(w.ways.map((x) => [x.id, x.low, x.high]))}`, Math.abs(w.ev / w.ebitda - w.multiple) > 1e-9 && 'multiple', w.ways.length < 3 && 'ways', (c.ticker != null) !== w.ways.some((x) => x.id === 'market') && 'market', ...reads(w.say, ...w.ways.map((x) => x.say))]; }, SOME.slice(0, 60))).toEqual([]);
  });

  it('finds buyers in the trade and among funds, who open below the most they could pay', () => {
    const found = SOME.map((c) => ({ c, buyers: buyersOf(c) }));
    // Only a listed company that is dear already can be left without a buyer.
    const none = found.filter((x) => !x.buyers.length); expect(none.filter((x) => (tradingOf(x.c)?.evEbitda ?? 0) < 13).map((x) => x.c.id)).toEqual([]); expect(none.length).toBeLessThan(4); expect(found.filter((x) => x.buyers.length < 3).length).toBeLessThan(15);
    expect(found.filter((x) => x.buyers.some((b) => b.kind === 'strategic') && x.buyers.some((b) => b.kind === 'financial')).length).toBeGreaterThan(0.75 * SOME.length);
    for (const { c, buyers } of found) {
      const names = buyers.map((b) => b.name); expect(new Set(names).size, c.id).toBe(names.length); expect(names).not.toContain(workingsOf(c.id).plan.owner.name); expect(names).not.toContain(c.name);
      for (const b of buyers) {
        expect(b.opens.ev, `${c.id} ${b.name}`).toBeLessThanOrEqual(b.most.ev); expect(b.most.multiple).toBeCloseTo(b.most.ev / usualEbitda(c).ebitda, 9);
        // Nobody opens below the share price.
        if (c.ticker) { expect(b.opens.premium!, `${c.id} ${b.name}`).toBeGreaterThan(/stream/.test(c.industry) ? 0.01 : 0.05); expect(b.most.perShare!).toBeGreaterThanOrEqual(b.opens.perShare!); }
        expect(reads(b.what, b.why, b.worry, b.how), c.id).toEqual([]);
      }
    }
  });

  it('lets a fund pay just what gives it its return, checked by running the buyout', () => {
    let tried = 0;
    for (const c of SOME.slice(0, 40)) for (const b of buyersOf(c).filter((x) => x.kind === 'financial' && !x.owns)) {
      const patient = /families/.test(b.what), goal = patient ? 0.15 : 0.2, r = runLbo({ ...buyoutOf(c, { debt: patient ? Math.round(4 * +/borrow ([\d.]+)x/.exec(b.how)![1]) / 4 : undefined }), price: b.most.multiple });
      expect(Math.abs(r.irr! - goal), `${c.id} ${b.name} ${r.irr}`).toBeLessThan(0.012); tried++;
    }
    expect(tried).toBeGreaterThan(20);
  });

  it('lets a fund pay more for EBITDA that the next owner would have and the books do not show', () => {
    let tried = 0;
    for (const c of SOME.slice(0, 40)) {
      const { ebitda } = usualEbitda(c), extra = roundTo(ebitda * 0.05, 2), plain = buyoutOf(c), more = buyoutOf(c, { extra }), revenue = last(c.history).is.revenue, margins = (x: typeof plain): number[] => x.plan!.margin as number[];
      // It is there from the first day, and in every year after that it is the same share of sales.
      expect(more.ebitda! - plain.ebitda!).toBeCloseTo(extra, 9); margins(more).forEach((m, i) => expect(m - margins(plain)[i]).toBeCloseTo(extra / revenue, 9));
      const [a, b] = [fundPays(c, 0.2, 0), fundPays(c, 0.2, extra)];
      expect(a).toBe(solveEntry(plain, 0.2)?.ev ?? null);
      if (a === null || b === null) continue;
      // The higher price still makes 20% a year when the buyout is run on the higher EBITDA.
      tried++; expect(b, c.id).toBeGreaterThan(a);
      const r = runLbo({ ...more, price: b / more.ebitda! }); expect(Math.abs(r.irr! - 0.2), c.id).toBeLessThan(0.001);
    }
    expect(tried).toBeGreaterThan(20);
  });

  it('never calls a fund new to the industry when the page of past deals has it as a buyer', () => {
    let fresh = 0;
    for (const c of SOME) { const met = new Set(pastDealsOf(c).map((d) => d.buyer)); for (const b of buyersOf(c)) if (/has not owned a company in this industry yet/.test(b.what)) { fresh++; expect(met.has(b.name), `${c.id} ${b.name}`).toBe(false); } }
    expect(fresh).toBeGreaterThan(20);
  });

  it('lets a company in the trade pay for what it saves and no more, within what it can raise', () => {
    for (const c of SOME) for (const b of buyersOf(c).filter((x) => x.kind === 'strategic')) {
      const value = tradingOf(c)?.ev ?? worthOf(c).ev, times = Math.min(value / usualEbitda(c).ebitda, 12), t = tradingOf(b.company!)!, step = b.most.ev > 1000 ? 10 : 5;
      expect(b.most.ev, `${c.id} ${b.name}`).toBeLessThanOrEqual(value + b.synergies * (times - 1) + step);
      if (/Its limit is the value/.test(b.how)) expect(b.most.ev).toBeGreaterThanOrEqual(value + b.synergies * (times - 1) - step);
      if (/pay in cash and owe/.test(b.how)) expect((t.debtToEbitda * t.ebitda + b.most.ev) / (t.ebitda + usualEbitda(c).ebitda + b.synergies)).toBeLessThan(3.85);
      expect(b.synergies).toBeGreaterThan(0); expect(b.synergies).toBeLessThan(0.12 * last(c.history).is.revenue);
    }
  });

  it('is the same every time', () => {
    const [a, b] = [0, 1].map(() => { const c = makeCompany(77, { health: 'steady' }); return roundTo(sum(buyersOf(c).map((x) => x.most.ev)), 6) + JSON.stringify([ownerOf(c), storyOf(c), earningsOf(c), pastDealsOf(c), worthOf(c), forecastOf(c, 5, 'management').differs]); });
    expect(a).toBe(b);
  });
});
