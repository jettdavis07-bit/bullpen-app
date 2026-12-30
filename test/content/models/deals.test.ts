/** The buyout and merger models: what holds for all of them, and their numbers against the engines the drills use, or a sum worked out here in another way. */
import { describe, expect, it } from 'vitest';
import { reading, shows } from '~/content/models/kit';
import * as page from '~/content/models/lbo/_page';
import * as highest from '~/content/models/lbo/highest-price';
import * as paper from '~/content/models/lbo/paper';
import * as sources from '~/content/models/lbo/sources';
import * as two from '~/content/models/lbo/two-loans';
import * as from from '~/content/models/lbo/where-from';
import * as whole from '~/content/models/lbo/whole';
import * as merger from '~/content/models/ma/_page';
import * as eps from '~/content/models/ma/accretion';
import * as purchase from '~/content/models/ma/purchase';
import * as mergers from '~/content/models/ma/whole';
import { Rng } from '~/core/rng';
import { loan, runLbo, solveEntry, valueBridge, type LboInput, type LboResult } from '~/finance/lbo';
import { runMerger, synergiesToBreakEven, type MergerInput } from '~/finance/merger';
import { runPurchase } from '~/finance/ppa';
import { Book, mark } from '~/sheet/engine';
import { holds, made } from './_all';

holds([...sources.models, ...paper.models, ...two.models, ...from.models, ...highest.models, ...whole.models, ...eps.models, ...purchase.models, ...mergers.models]);

const seeds = (n: number): Rng[] => Array.from({ length: n }, (_, i) => new Rng(`numbers ${i}`));

describe('sources and uses', () => {
  it('comes to the check our buyout engine writes', () => {
    for (const rng of seeds(20)) {
      const d = sources.draw(rng), { n } = reading(sources.build(d));
      // The engine buys the business free of cash and debt. Here the old debt is repaid and the old cash is found, which comes to the same check.
      const r = runLbo({ revenue: d.ebitda * 5, ebitda: d.ebitda, price: d.multiple, minCash: d.minCash, dealFees: d.dealFee, rollover: d.roll, debt: [loan('termB', { turns: d.term, fee: d.loanFee }), loan('seniorNotes', { turns: d.notes, fee: d.loanFee })] });
      expect(n('sponsor', 'money')).toBeCloseTo(r.opening.sponsor, 9);
      expect(n('uses_total', 'cost')).toBeCloseTo(r.opening.total + d.oldCash, 9);
      expect(n('sources_total', 'money')).toBeCloseTo(n('uses_total', 'cost'), 9);
      expect(n('owned')).toBeCloseTo(r.opening.sponsorShare, 9);
    }
  });
  it('has a price, a check and a debt that make sense', () => {
    for (const rng of seeds(60)) {
      const d = sources.draw(rng), { n } = reading(sources.build(d));
      expect(n('cushion')).toBeGreaterThan(0.35); expect(n('cushion')).toBeLessThan(0.65); expect(d.notes).toBeGreaterThanOrEqual(0.5);
      expect((n('ev') * 2) / 3, 'the lenders are covered after a fall of a third').toBeGreaterThan(n('leverage') * d.ebitda);
      expect(n('owned')).toBeGreaterThan(0.8); expect(n('equity_price')).toBeGreaterThan(0);
      expect(d.oldCash, 'some of the cash that is found is left over').toBeGreaterThanOrEqual(d.minCash);
    }
  });
});

describe('the paper buyout', () => {
  /** The same question done year by year without a sheet. */
  const byHand = (p: paper.Paper): { moic: number; irr: number } => {
    const price = p.revenue * p.margin * p.multiple, debt = price * p.debt;
    let sales = p.revenue, saved = 0;
    for (let i = 0; i < 5; i++) { const next = sales * (1 + p.growth), ebitda = next * p.margin, interest = debt * p.rate; saved += ebitda - interest - (ebitda - next * p.da - interest) * p.tax - next * p.capex - (next - sales) * p.nwc; sales = next; }
    const moic = (sales * p.margin * p.multiple - debt + saved) / (price - debt);
    return { moic, irr: Math.exp(Math.log(moic) / 5) - 1 };
  };
  it('gives the answer of a pencil', () => {
    for (const rng of seeds(20)) { const p = paper.draw(rng), { n } = reading(paper.build(p)), h = byHand(p); expect(n('moic')).toBeCloseTo(h.moic, 9); expect(n('irr')).toBeCloseTo(h.irr, 9); }
  });
  it('is right that the short cuts hardly change the answer', () => {
    for (const rng of seeds(60)) {
      const p = paper.draw(rng), { n } = reading(paper.build(p));
      const r = runLbo({ revenue: p.revenue, ebitda: p.revenue * p.margin, price: p.multiple, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', amount: n('debt'), rate: p.rate, sweep: true }], plan: { growth: p.growth, capex: p.capex, depreciation: p.da, workingCapital: p.nwc, taxRate: p.tax, interestOn: 'opening' }, exit: { year: 5, multiple: p.multiple } });
      expect(Math.abs(r.irr! - n('irr')), 'points of IRR between the paper and the full model').toBeLessThan(0.01);
      expect(n('moic')).toBeGreaterThan(1.5); expect(n('moic')).toBeLessThan(3.8);
    }
  });
  it('is right that more debt and more growth always help in its table', () => {
    for (const rng of seeds(60)) {
      const p = paper.draw(rng), w = paper.build(p), { book } = reading(w), { top, left } = w.tables.grid, read = (r: number, c: number): number => book.value({ sheet: 'Model', row: top + 1 + r, col: left + 1 + c }) as number;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
        if (r) expect(read(r, c), 'more debt').toBeGreaterThan(read(r - 1, c));
        if (c) expect(read(r, c), 'more growth').toBeGreaterThan(read(r, c - 1));
      }
    }
  });
});

/** The same buyout in the engine behind the drills. */
export const engineOf = (c: page.Buyout, ebitda: number): LboResult => runLbo({
  revenue: c.revenue, ebitda, price: c.multiple, minCash: c.minCash, dealFees: c.dealFee, rollover: c.managers,
  debt: [loan('termB', { turns: c.term, rate: { spread: c.spread }, repay: c.repay, sweep: true, fee: c.loanFee, term: c.feeYears }), loan('seniorNotes', { turns: c.notes, rate: c.notesRate, call: [], fee: c.loanFee, term: c.feeYears })],
  plan: { years: 5, growth: c.growth, margin: c.margins, capex: c.capex, depreciation: c.da, workingCapital: c.nwc, taxRate: c.tax, baseRate: c.sofr, interestOn: 'opening' }, exit: { year: 5, multiple: c.exit },
});
describe('the whole buyout', () => {
  it('agrees with our buyout engine, line by line', () => {
    for (const rng of seeds(12)) {
      const c = page.draw(rng), { n } = reading(page.build(c, 'Test', true)), r = engineOf(c, n('earned'));
      expect(n('sponsor', 'money')).toBeCloseTo(r.opening.sponsor, 6); expect(n('uses_total', 'cost')).toBeCloseTo(r.opening.total, 6); expect(n('closed')).toBe(0);
      page.YEARS.forEach((y, i) => {
        const now = r.years[i], sold = r.exits[i];
        expect(n('ebitda', y)).toBeCloseTo(now.ebitda, 6); expect(n('fee_cost', y)).toBeCloseTo(now.feeCost, 6); expect(n('int_term', y) + n('int_notes', y)).toBeCloseTo(now.interest, 6);
        expect(n('taxes', y)).toBeCloseTo(now.tax, 6); expect(n('profit', y)).toBeCloseTo(now.netIncome, 6); expect(n('free', y)).toBeCloseTo(now.freeCash, 6);
        expect(-n('required', y)).toBeCloseTo(now.required, 6); expect(-n('swept', y)).toBeCloseTo(now.swept, 6); expect(n('term', y) + n('notes', y)).toBeCloseTo(now.debt, 6); expect(n('cash', y)).toBeCloseTo(now.cash, 6);
        expect(n('moic', y)).toBeCloseTo(sold.moic!, 8); expect(n('irr', y)).toBeCloseTo(sold.irr!, 8); expect(n('check', y)).toBe(0);
      });
      expect(n('a_irr')).toBeCloseTo(r.irr!, 8);
      expect(n('a_lower')).toBeCloseTo(engineOf({ ...c, exit: c.exit - 1 }, n('earned')).irr!, 8);
    }
  });
  it('is a deal somebody would do', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(page.build(page.draw(rng), 'Test', true)), irr = n('irr', 2031);
      expect(irr).toBeGreaterThan(0.12); expect(irr).toBeLessThan(0.28);
      expect(n('cover', 2027)).toBeGreaterThan(2); expect(n('leverage', 2026)).toBeLessThanOrEqual(5.75); expect(n('sponsor', 'money') / n('uses_total', 'cost')).toBeGreaterThan(0.35);
      for (const y of page.YEARS) { expect(n('free', y) + n('required', y), 'enough cash for the required payment').toBeGreaterThan(0); expect(n('term', y), 'some of the term loan is left').toBeGreaterThan(0); }
    }
  });
});

describe('two loans and a sale', () => {
  it('pays back what a loop pays back, and earns what the owners earn', () => {
    for (const rng of seeds(20)) {
      const d = two.draw(rng), { n } = reading(two.build(d));
      let term = d.term, cash = d.cash;
      two.YEARS.forEach((y, i) => {
        const interest = term * d.termRate + d.notes * d.notesRate, free = d.ebitda[i + 1] - interest - (d.ebitda[i + 1] - d.da[i] - interest) * 0.25 - d.capex[i] - d.nwc[i], paid = Math.min(term, Math.max(d.repay, cash + free - d.cash));
        term -= paid; cash += free - paid;
        expect(n('term', y)).toBeCloseTo(term, 9); expect(n('cash', y)).toBeCloseTo(cash, 9);
        const back = d.ebitda[i + 1] * d.multiple - term - d.notes + cash;
        expect(n('moic', y)).toBeCloseTo(back / d.put, 9); expect(d.put * (1 + n('irr', y)) ** (i + 1)).toBeCloseTo(back, 6);
      });
    }
  });
  it('says true things about waiting, and about cash that is never short', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(two.build(two.draw(rng))), of = (key: string): number[] => two.YEARS.map((y) => n(key, y));
      const moic = of('moic'), paid = of('repaid'), cash = of('cash');
      moic.slice(1).forEach((m, i) => expect(m, 'waiting brings more money').toBeGreaterThan(moic[i]));
      paid.slice(1).forEach((p, i) => expect(p, 'each year pays back more').toBeGreaterThan(paid[i]));
      cash.forEach((c) => expect(c, 'cash is always the minimum').toBeCloseTo(n('min_cash'), 9));
      expect(n('int_notes', 2027) / n('int_term', 2027), 'notes cost more').toBeGreaterThan(n('notes', 2026) / n('term', 2026));
      expect(n('irr', 2031)).toBeGreaterThan(0.12); expect(n('irr', 2031)).toBeLessThan(0.28);
    }
  });
});

/** A plain buyout for the engine: one loan that takes all spare cash. */
const plain = (rng: Rng): LboInput => ({
  revenue: rng.step(300, 800, 50), ebitda: 0, price: rng.step(8, 12, 0.5), dealFees: 0.025, minCash: 15, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', turns: 4.5, rate: 0.08, sweep: true }],
  plan: { growth: rng.float(0.04, 0.09, 2), margin: [0.21, 0.215, 0.22, 0.22, 0.225], capex: 0.035, depreciation: 0.03, workingCapital: 0.1, taxRate: 0.25, interestOn: 'opening' }, exit: { year: 5, multiple: rng.step(8, 12, 0.5) },
});
describe('where the return came from', () => {
  it('splits a buyout the way our engine splits it', () => {
    for (const rng of seeds(12)) {
      const input = plain(rng), r = runLbo({ ...input, ebitda: input.revenue * 0.2 }), last = r.years[4], split = valueBridge(r);
      const side: from.Side = { revenue: [input.revenue, last.revenue], ebitda: [r.input.ebitda, last.ebitda], multiple: [r.opening.multiple, r.exit.multiple], debt: [r.opening.debt - r.opening.cash, r.exit.debt - r.exit.cash], fees: r.opening.fees };
      const { n } = reading(from.build({ one: side, two: side })), part = (id: string): number => split.parts.find((p) => p.id === id)?.value ?? 0;
      expect(n('put', 'm_one')).toBeCloseTo(split.put, 6); expect(n('got', 'm_one')).toBeCloseTo(split.back, 6); expect(n('gain', 'm_two')).toBeCloseTo(split.gain, 6);
      expect(n('growth', 'd_one')).toBeCloseTo(part('revenue'), 6); expect(n('margin', 'd_one')).toBeCloseTo(part('margin'), 6); expect(n('rerated', 'd_two')).toBeCloseTo(part('multiple'), 6);
      expect(n('repaid', 'd_one')).toBeCloseTo(part('cash'), 6); expect(n('costs', 'd_two')).toBeCloseTo(part('fees'), 6);
    }
  });
  it('draws two deals with the same multiple of money and opposite reasons', () => {
    for (const rng of seeds(60)) {
      const { n } = reading(from.build(from.draw(rng))), share = (c: string, ...keys: string[]): number => keys.reduce((s, k) => s + n(k, `s_${c}`), 0);
      expect(Math.abs(n('moic', 'm_one') - n('moic', 'm_two'))).toBeLessThan(0.01); expect(n('moic', 'm_one').toFixed(1)).toBe(n('moic', 'm_two').toFixed(1));
      expect(share('one', 'growth', 'margin')).toBeGreaterThan(0.8); expect(share('two', 'repaid', 'rerated')).toBeGreaterThan(0.6); expect(share('two', 'growth', 'margin')).toBeLessThan(0.45);
      expect(n('check')).toBe(0);
    }
  });
});

describe('the most a sponsor can pay', () => {
  it('finds the price our engine finds by trying', () => {
    for (const rng of seeds(12)) {
      const input = plain(rng), sized = { ...input, ebitda: input.revenue * 0.2 }, target = rng.pick([0.15, 0.2, 0.25]), r = runLbo(sized), found = solveEntry(sized, target)!;
      const b: highest.Bid = { ebitda: [sized.ebitda, ...r.years.slice(0, 5).map((y) => y.ebitda)], spare: r.years.slice(0, 5).map((y) => y.freeCash), exit: r.exit.multiple, target, turns: 4.5, fee: 0.025, cash: 15, rival: 12 }, { n } = reading(highest.build(b));
      expect(n('most_x')).toBeCloseTo(found.multiple, 5); expect(n('price')).toBeCloseTo(found.ev, 3);
      expect(n('irr')).toBeCloseTo(runLbo({ ...sized, price: 12 }).irr!, 8);
      expect(highest.most(b)).toBeCloseTo(n('most_x'), 9);
    }
  });
  it('always has a rival who bids more and earns less', () => {
    for (const rng of seeds(60)) {
      const b = highest.draw(rng), { n } = reading(highest.build(b));
      expect(b.rival).toBeGreaterThan(n('most_x') + 0.4); expect(n('irr')).toBeLessThan(n('target') - 0.015); expect(n('irr')).toBeGreaterThan(0.08);
      expect(n('owed'), 'some debt is left').toBeGreaterThan(n('loan') * 0.2); expect(n('most_x')).toBeGreaterThan(7); expect(n('most') / (n('most') + n('loan')), 'equity in the price').toBeGreaterThan(0.35);
      expect((n('most') + n('loan') - n('min_cash')) * (1 - n('fee')), 'taking the fee off is a little too low').toBeLessThan(n('price'));
    }
  });
});

describe('the buyout with five mistakes', () => {
  const task = whole.models.find((m) => m.id === 'lbo.careless')!;
  const runs = Array.from({ length: 40 }, (_, i) => ({ i, run: made(task, i + 1) }));
  it('shows every mistake in its numbers, in cells of their own', () => {
    for (const { i, run } of runs) {
      expect(shows(run), `draw ${i + 1}`).toBe(true);
      expect(new Set(run.planted!.map((p) => `${p.at.row},${p.at.col}`)).size, `draw ${i + 1}`).toBe(5);
      expect(mark(new Book(run.start), new Book(run.key), run.checks).filter((m) => m.verdict === 'right')).toEqual([]);
    }
  });
  it('has hints that are true', () => {
    let short = 0, open = 0, price = 0, sideways = 0;
    for (const { run } of runs) {
      const bad = new Book(run.start), key = new Book(run.key), row = (label: string): number => { for (let r = 0; r < 80; r++) if (key.text({ sheet: 'Model', row: r, col: 0 }) === label && [2, 3].some((c) => typeof key.value({ sheet: 'Model', row: r, col: c }) === 'number')) return r; throw new Error(label); };
      const at = (label: string, col: number): number => bad.value({ sheet: 'Model', row: row(label), col }) as number, cols = [3, 4, 5, 6, 7], label = (p: { at: { row: number } }): string => key.text({ sheet: 'Model', row: p.at.row, col: 0 });
      for (const p of run.planted!) {
        if (label(p).startsWith('Swept')) { short++; const cash = cols.map((c) => at('Cash', c)); expect(cash[p.at.col - 3]).toBeLessThan(Math.min(...cash.filter((_, j) => j !== p.at.col - 3)) - 0.5); }
        if (label(p) === 'Sponsor') { open++; expect(Math.abs(at('Sources less uses', 2))).toBeGreaterThan(1); }
        if (label(p).startsWith('Enterprise value')) { price++; expect(at('Enterprise value', 2) / at('EBITDA', 2)).toBeGreaterThan(((key.value({ sheet: 'Model', row: row('Enterprise value'), col: 2 }) as number) / at('EBITDA', 2)) * 1.05); }
        if (p.at.col > 2) sideways++;
      }
      expect(run.planted!.filter((p) => p.at.col > 2), 'four sit in a row with other years').toHaveLength(4);
    }
    expect([short, open, price].every((n) => n > 3), `each kind comes up: ${short}, ${open}, ${price}`).toBe(true); expect(sideways).toBe(160);
  });
});

describe('accretion and dilution', () => {
  const inputOf = (o: eps.Offer): MergerInput => ({
    buyer: { netIncome: o.buyer.income, shares: o.buyer.shares, price: o.buyer.price, taxRate: o.tax }, target: { netIncome: o.target.income, shares: o.target.shares, price: o.target.price, taxRate: o.tax },
    offer: { premium: o.premium }, mix: { cash: o.cash, stock: o.stock, debt: 1 - o.cash - o.stock }, cashRate: o.cashRate, debtRate: o.debtRate, synergies: { yearly: o.synergies }, years: 1,
  });
  it('agrees with our merger engine', () => {
    for (const rng of seeds(20)) {
      const o = eps.draw(rng), { n } = reading(eps.build(o)), r = runMerger(inputOf(o));
      expect(n('price')).toBeCloseTo(r.price.equity, 6); expect(n('issued')).toBeCloseTo(r.funding.newShares, 9); expect(n('debt')).toBeCloseTo(r.funding.debt, 6);
      expect(n('together')).toBeCloseTo(r.years[0].netIncome, 6); expect(n('eps')).toBeCloseTo(r.years[0].eps, 9); expect(n('change')).toBeCloseTo(r.years[0].percent!, 9); expect(n('owned')).toBeCloseTo(r.ownership.target, 9);
      expect(n('needed')).toBeCloseTo(synergiesToBreakEven(inputOf(o)).needed, 6);
      // With exactly that much in synergies, nothing changes.
      expect(reading(eps.build({ ...o, synergies: n('needed') })).n('change')).toBeCloseTo(0, 9);
    }
  });
  it('raises earnings per share in some draws and lowers them in others', () => {
    const up = seeds(60).map((rng) => reading(eps.build(eps.draw(rng))).n('change')), good = up.filter((x) => x > 0).length;
    expect(good).toBeGreaterThan(18); expect(good).toBeLessThan(54); expect(Math.max(...up.map(Math.abs))).toBeLessThan(0.15);
  });
});

describe('where the price goes', () => {
  it('agrees with our purchase accounting, year by year', () => {
    for (const rng of seeds(20)) {
      const p = purchase.draw(rng), { n } = reading(purchase.build(p)), r = runPurchase({ price: p.price, bookEquity: purchase.equityOf(p.target), oldGoodwill: p.target.goodwill, writeUps: { intangibles: p.names, years: p.life, ppe: p.up, ppeYears: p.years }, taxRate: p.tax });
      expect(n('rest')).toBeCloseTo(r.goodwill, 9); expect(-n('dtl')).toBeCloseTo(r.deferredTax, 9); expect(n('fair')).toBeCloseTo(r.netAssets, 9); expect(n('check')).toBe(0);
      purchase.YEARS.forEach((y, i) => { expect(n('hit', y)).toBeCloseTo(-r.years[i].netIncome, 9); expect(n('left', y)).toBeCloseTo(r.years[i].deferredTax, 9); });
    }
  });
  it('balances for both companies and together, with money left in the bank', () => {
    for (const rng of seeds(60)) {
      const p = purchase.draw(rng), { n } = reading(purchase.build(p));
      expect(n('assets', 'b')).toBeCloseTo(n('claims', 'cb'), 9); expect(n('assets', 't')).toBeCloseTo(n('claims', 'ct'), 9); expect(n('assets', 'x')).toBeCloseTo(n('claims', 'cx'), 9);
      expect(n('equity', 'cboth')).toBe(purchase.equityOf(p.buyer)); expect(n('equity', 'ct')).toBeGreaterThan(100); expect(n('cash', 'both')).toBeGreaterThan(50); expect(n('rest')).toBeGreaterThan(0); expect(n('left', 2031)).toBeGreaterThan(0);
      // "A quarter of that back": goodwill is lower by the write-ups less the tax on them.
      expect(n('rest')).toBeCloseTo(p.price - (purchase.equityOf(p.target) - p.target.goodwill) - 0.75 * (p.names + p.up), 9);
    }
  });
});

describe('a merger over three years', () => {
  const inputOf = (m: merger.Merger): MergerInput => ({
    buyer: { netIncome: m.buyer.income, shares: m.buyer.shares, price: m.buyer.price, taxRate: m.tax, ebitda: m.buyer.ebitda, debt: m.buyer.debt }, target: { netIncome: m.target.income, shares: m.target.shares, price: m.target.price, taxRate: m.tax, ebitda: m.target.ebitda, debt: m.target.debt },
    offer: { premium: m.premium }, mix: { cash: m.cash, stock: m.stock, debt: 1 - m.cash - m.stock }, cashRate: m.cashRate, debtRate: m.debtRate, fees: { deal: m.dealFee, financing: m.loanFee, term: m.feeYears }, synergies: { yearly: m.synergies, reached: m.reached }, writeUps: { intangibles: m.names, years: m.life }, years: 3,
  });
  it('agrees with our merger and purchase engines', () => {
    for (const rng of seeds(20)) {
      const m = merger.draw(rng), { n } = reading(merger.build(m, 'A', 'B')), r = runMerger(inputOf(m));
      expect(n('price')).toBeCloseTo(r.price.equity, 6); expect(n('cash')).toBeCloseTo(r.funding.cash + r.funding.fees, 6); expect(n('issued')).toBeCloseTo(r.funding.newShares, 9); expect(n('owned')).toBeCloseTo(r.ownership.target, 9); expect(n('leverage')).toBeCloseTo(r.years[0].leverage!, 9);
      expect(n('goodwill')).toBeCloseTo(runPurchase({ price: n('price'), bookEquity: m.target.book, writeUps: { intangibles: m.names, years: m.life }, taxRate: m.tax }).goodwill, 6);
      merger.YEARS.forEach((y, i) => {
        expect(n('together', y)).toBeCloseTo(r.years[i].netIncome, 6); expect(n('eps', y)).toBeCloseTo(r.years[i].eps, 9); expect(n('change', y)).toBeCloseTo(r.years[i].percent!, 9); expect(n('change_before', y)).toBeCloseTo(r.years[i].cashPercent!, 9);
        expect(n('needed', y)).toBeCloseTo(synergiesToBreakEven(inputOf(m), i + 1).needed, 6);
      });
    }
  });
  it('is a deal a board would look at', () => {
    let turns = 0;
    for (const rng of seeds(60)) {
      const { n } = reading(merger.build(merger.draw(rng), 'A', 'B')), change = merger.YEARS.map((y) => n('change', y));
      expect(n('goodwill')).toBeGreaterThan(0); expect(n('leverage')).toBeGreaterThan(0.8); expect(n('leverage')).toBeLessThan(4); expect(Math.max(...change.map(Math.abs))).toBeLessThan(0.15);
      expect(change[2], 'it gets better as the synergies arrive').toBeGreaterThan(change[0]);
      if (change[0] < 0 && change[2] > 0) turns++;
    }
    expect(turns, 'draws that start dilutive and turn').toBeGreaterThan(5);
  });
  it('shows all four mistakes, three of them in rows', () => {
    const task = mergers.models.find((m) => m.id === 'ma.careless')!;
    for (let i = 1; i <= 40; i++) { const run = made(task, i); expect(shows(run), `draw ${i}`).toBe(true); expect(run.planted).toHaveLength(4); expect(new Set(run.planted!.map((p) => `${p.at.row},${p.at.col}`)).size).toBe(4); expect(new Set(run.planted!.slice(1).map((p) => p.at.col)).size, 'a year each').toBe(3); }
  });
});
