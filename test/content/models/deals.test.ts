/** The buyout and merger models: what holds for all of them, and their numbers against the engines the drills use, or a sum worked out here in another way. */
import { describe, expect, it } from 'vitest';
import { reading, shows } from '~/content/models/kit';
import * as page from '~/content/models/lbo/_page';
import * as paper from '~/content/models/lbo/paper';
import * as sources from '~/content/models/lbo/sources';
import * as whole from '~/content/models/lbo/whole';
import { Rng } from '~/core/rng';
import { loan, runLbo, type LboResult } from '~/finance/lbo';
import { Book, mark } from '~/sheet/engine';
import { holds, made } from './_all';

holds([...sources.models, ...paper.models, ...whole.models]);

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
