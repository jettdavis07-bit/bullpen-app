/** The merger model: deals worked out by hand, the quick rules against the full model, the solvers put back in, and the words. */
import { describe, expect, it } from 'vitest';
import { range, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { accretionTable, bestMix, contribution, DIALS, highestPremium, mergerNotes, mergerSteps, QUICK_RULES, RULE_BREAKERS, runMerger, synergiesToBreakEven, valueSplit, verdict, yields, type MergerInput, type RuleId, type Side } from '~/finance/merger';
import { blockProblems } from '../../helpers/task';
import { badly, badSteps, near } from './helpers';

/** The buyer earns $100m on 50m shares at $40: $2.00 a share, 20 times. The target earns $30m on 20m shares at $20. 25% more is $25, or $500m in all. */
const deal = (more: Partial<MergerInput> = {}, target: Partial<Side> = {}, buyer: Partial<Side> = {}): MergerInput => ({ buyer: { netIncome: 100, shares: 50, price: 40, ...buyer }, target: { netIncome: 30, shares: 20, price: 20, ...target }, offer: { premium: 0.25 }, mix: { stock: 1 }, cashRate: 0.04, debtRate: 0.08, ...more });
const rule = (id: RuleId) => QUICK_RULES.find((r) => r.id === id)!;
const line = (d: MergerInput, id: string, year = 1) => runMerger(d).years[year - 1].lines.find((l) => l.id === id)?.after ?? 0;

describe('one deal, paid for in different ways', () => {
  it('all stock: 12.5m new shares, and 130 over 62.5m is $2.08', () => {
    const r = runMerger(deal()), y = r.years[0];
    expect(r.price).toMatchObject({ perShare: 25, premium: 0.25, equity: 500, ev: 500 }); near(r.price.pe, 500 / 30); near(r.buyerPe, 20);
    expect(r.funding).toMatchObject({ cash: 0, debt: 0, stock: 500, newShares: 12.5, exchangeRatio: 0.625, cashPerShare: 0 }); expect(r.ownership).toEqual({ buyer: 0.8, target: 0.2 });
    near(y.eps, 2.08); near(y.alone, 2); near(y.accretion, 0.08); near(y.percent, 0.04); near(y.cashEps, 2.08);
  });
  it('all cash: 500 at 4% is 20, 15 after tax, so 115 over 50m is $2.30', () => { const y = runMerger(deal({ mix: { cash: 1 } })).years[0]; near(y.eps, 2.3); near(y.percent, 0.15); });
  it('all debt at 8%: 30 after tax, exactly what the target earns, so nothing moves', () => { const r = runMerger(deal({ mix: { debt: 1 } })); near(r.years[0].eps, 2); near(r.years[0].accretion, 0); expect(verdict(r)).toBe('EPS stays at $2.00 in year 1, so the deal breaks even.'); });
  // Cash 100 costs 3, debt 150 costs 9, stock 250 is 6.25m shares: 118 / 56.25
  it('some of each', () => { const r = runMerger(deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 } })); near(r.years[0].netIncome, 118); near(r.shares, 56.25); near(r.years[0].eps, 118 / 56.25); near(r.funding.exchangeRatio, 0.3125); near(r.funding.cashPerShare, 12.5); });
  it('takes the offer as a premium, a price or a total', () => { for (const offer of [{ premium: 0.25 }, { perShare: 25 }, { total: 500 }]) near(runMerger(deal({ offer })).years[0].eps, 2.08); expect(runMerger(deal({ offer: { total: 500 } }, { price: undefined })).price.premium).toBeNull(); });
});

describe('everything that changes earnings', () => {
  it('phases synergies in, after tax', () => { const d = deal({ synergies: { yearly: 40, reached: [0.25, 0.5, 1] }, years: 4 }); expect([1, 2, 3, 4].map((y) => line(d, 'synergies', y))).toEqual([7.5, 15, 30, 30]); });
  // 200 over 10 years is 20 and 50 over 5 is 10. After tax 15 and 7.5, so 107.5 over 62.5m. Before the 15 of amortization, 122.5
  it('takes off amortization and depreciation, and puts amortization back for cash EPS', () => {
    const r = runMerger(deal({ writeUps: { intangibles: 200, years: 10, ppe: 50, ppeYears: 5 }, years: 6 })), y = r.years[0];
    near(y.eps, 1.72); near(y.cashEps, 1.96); near(y.percent, -0.14); near(y.cashPercent, -0.02); expect(r.years[5].lines.some((l) => l.id === 'depreciation')).toBe(false); near(r.years[5].cashEps, 2.08);
  });
  // 250 of debt at 2% is 5 of fees, 1 a year for 5 years. That and the bankers’ 10 come out of cash that earned 4%
  it('spreads financing fees, and charges for the cash that fees use', () => { const d = deal({ mix: { debt: 0.5, stock: 0.5 }, fees: { deal: 10, financing: 0.02, term: 5 }, years: 6 }); near(line(d, 'financing'), -0.75); near(line(d, 'cash'), -0.45); near(line(d, 'financing', 6), 0); near(runMerger(d).funding.fees, 15); });
  it('replaces the target’s debt at the new rate', () => { near(line(deal({ debtRate: 0.07, refinance: { rate: 0.09 } }, { debt: 100 }), 'refinance'), 1.5); near(line(deal({ debtRate: 0.07, refinance: { rate: 0.09 } }, { debt: 100, taxRate: 0.4 }, { taxRate: 0.2 }), 'refinance'), 100 * (0.09 * 0.6 - 0.07 * 0.8)); });
  it('taxes each thing where it happens', () => { const d = deal({ mix: { cash: 1 }, synergies: { yearly: 10 }, writeUps: { intangibles: 200 } }, { taxRate: 0.3 }, { taxRate: 0.2 }); near(line(d, 'amortization'), -14); near(line(d, 'cash'), -16); near(line(d, 'synergies'), 8); });
  it('follows earnings that change by year', () => { const r = runMerger(deal({}, { netIncome: [30, 40] }, { netIncome: [100, 110, 121] })); near(r.years[2].alone, 2.42); near(r.years[2].eps, 161 / 62.5); });
  // New debt of 250 on top of 100 and 40, over 200 + 60 of EBITDA
  it('adds up debt and cash', () => { const r = runMerger(deal({ mix: { debt: 0.5, cash: 0.5 }, fees: { deal: 5 } }, { ebitda: 60, debt: 40, cash: 15 }, { ebitda: 200, debt: 100, cash: 300 })); near(r.after.debt, 390); near(r.after.cash, 60); near(r.years[0].leverage, 1.5); near(r.price.ev, 525); });
  it('still makes sense when the buyer loses money', () => { const y = runMerger(deal({}, { netIncome: 10 }, { netIncome: -50 })).years[0]; near(y.alone, -1); near(y.eps, -0.64); near(y.percent, 0.36); expect(runMerger(deal({}, {}, { netIncome: 0 })).years[0].percent).toBeNull(); });
});

describe('the quick rules', () => {
  it('compares two P/Es', () => { expect(rule('pe').test(deal())).toMatchObject({ accretive: true, say: 'The buyer trades at 20x and pays 16.7x, so an all-stock deal is accretive.' }); expect(rule('pe').test(deal({ offer: { premium: 1 } })).accretive).toBe(false); expect(rule('pe').test(deal({ offer: { perShare: 30 } }))).toMatchObject({ accretive: null, say: 'Both P/Es are 20x, so EPS does not move.' }); });
  it('writes close numbers so that they can be told apart', () => { expect(rule('pe').test(deal({ offer: { total: 599.7 } })).say).toBe('The buyer trades at 20x and pays 19.99x, so an all-stock deal is accretive.'); expect(rule('blend').test(deal({ offer: { total: 599.9 } })).say).toBe('The money costs 5%, and the target earns 5.001% on its price. So the deal is accretive.'); });
  it('compares a yield of 6% with 3% for cash, 6% for debt and 5% for stock', () => { const y = yields(deal()); near(y.target, 0.06); near(y.cash, 0.03); near(y.debt, 0.06); near(y.stock, 0.05); expect(rule('yield').test(deal({ mix: { cash: 1 } })).accretive).toBe(true); expect(rule('yield').test(deal({ mix: { cash: 0.5, debt: 0.5 }, debtRate: 0.1 }))).toMatchObject({ accretive: null }); });
  it('blends: 20% at 3%, 30% at 6% and 50% at 5% is 4.9%', () => { const a = rule('blend').test(deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 } })); near(a.against, 0.049); expect(a.say).toBe('20% cash at 3%, 30% debt at 6%, and 50% stock at 5% average 4.9%, and the target earns 6% on its price. So the deal is accretive.'); });
  /** Anything the rules allow: two companies that make money, any price, any mix, and nothing else going on. */
  const simple = (rng: Rng, mix: MergerInput['mix']): MergerInput => ({ buyer: { netIncome: rng.float(5, 900), shares: rng.float(5, 800), price: rng.float(4, 200), taxRate: rng.float(0.1, 0.4) }, target: { netIncome: rng.float(1, 400), shares: rng.float(1, 300), price: rng.float(2, 150) }, offer: { premium: rng.float(-0.1, 0.8) }, mix, cashRate: rng.float(0.005, 0.06), debtRate: rng.float(0.02, 0.14) });
  it('agrees with the full model every time in 1,000 random deals with any mix', () => {
    const rng = new Rng('blend'), seen = { up: 0, down: 0 };
    for (let i = 0; i < 1000; i++) { const a = rng.next(), b = rng.next() * (1 - a), d = simple(rng, { cash: a, debt: b, stock: 1 - a - b }), up = runMerger(d).years[0].accretion > 0; expect(rule('blend').test(d).accretive).toBe(up); seen[up ? 'up' : 'down']++; const y = rule('yield').test(d).accretive; if (y !== null) expect(y).toBe(up); }
    expect(Math.min(seen.up, seen.down)).toBeGreaterThan(100);
  });
  it('agrees when there is only one kind of money, 900 times', () => { const rng = new Rng('one'); for (let i = 0; i < 900; i++) { const kind = (['cash', 'debt', 'stock'] as const)[i % 3], d = simple(rng, { [kind]: 1 }), up = runMerger(d).years[0].accretion > 0; expect(rule('yield').test(d).accretive).toBe(up); if (kind === 'stock') expect(rule('pe').test(d).accretive).toBe(up); } });
  it('will not judge a company that loses money by its P/E', () => expect(rule('pe').test(deal({}, { netIncome: -10 })).accretive).toBeNull());
  it('shows deals where each rule is wrong', () => { for (const b of RULE_BREAKERS) { const r = runMerger({ ...b.input, years: 5 }), says = rule(b.rule).test(b.input).accretive; expect(says, b.name).not.toBe(r.years[b.year - 1].accretion > 0); } });
  it('is right again once the thing that broke the rule is gone', () => { for (const b of RULE_BREAKERS.filter((x) => x.name !== 'A loss')) { const { synergies: _s, writeUps: _w, fees: _f, ...rest } = b.input; expect(rule(b.rule).test(rest).accretive, b.name).toBe(runMerger(rest).years[0].accretion > 0); } });
});

describe('turned around', () => {
  // At $40 a share, 130 over 70m shares is short of $2.00 by 10 after tax, which is 13.33 before
  it('finds the synergies that break even', () => { const a = synergiesToBreakEven(deal({ offer: { premium: 1 } })); near(a.needed, 40 / 3); near(a.extra, 40 / 3); const b = synergiesToBreakEven(deal({ offer: { premium: 1 }, synergies: { yearly: 5 } })); near(b.needed, 40 / 3); near(b.extra, 25 / 3); near(synergiesToBreakEven(deal()).needed, -20 / 3); });
  // All stock: 20 times 30 is 600. All debt: 30 over 6% is 500. All cash: 30 over 3% is 1,000
  it.each([['stock', 600, 0.5], ['debt', 500, 0.25], ['cash', 1000, 1.5]] as const)('finds the highest premium paid in %s', (kind, total, premium) => { const a = highestPremium(deal({ mix: { [kind]: 1 } }))!; near(a.total, total, 1e-6); near(a.premium, premium, 1e-8); });
  it('puts both answers back into the model', () => {
    const rng = new Rng('back');
    for (let i = 0; i < 300; i++) {
      const a = rng.next(), d = deal({ mix: { cash: a, stock: 1 - a }, offer: { premium: rng.float(0, 0.6) }, writeUps: { intangibles: rng.float(0, 100) }, fees: { deal: 5 }, synergies: { yearly: rng.float(0, 30), reached: [0.5, 1] } }, { netIncome: rng.float(5, 60) }), year = rng.int(1, 3);
      const s = synergiesToBreakEven(d, year), part = year === 1 ? 0.5 : 1; near(runMerger({ ...d, synergies: { yearly: s.needed / part, reached: [0.5, 1] } }).years[year - 1].accretion, 0, 1e-9);
      const p = highestPremium(d, year); if (p) near(p.result.years[year - 1].accretion, 0, 1e-9);
    }
  });
  it('knows when no price is low enough', () => { expect(highestPremium(deal({}, { netIncome: -5 }))).toBeNull(); expect(highestPremium(deal({ mix: { cash: 1 }, cashRate: 0 }))).toBeNull(); });
  it('pays with the best mix inside the limits, compared with trying every one', () => {
    const rng = new Rng('mix');
    for (let i = 0; i < 60; i++) {
      const d = deal({ cashRate: rng.float(0.01, 0.07), debtRate: rng.float(0.03, 0.12), fees: { deal: 10, financing: 0.02 } }, { ebitda: 60, debt: 40 }, { ebitda: 200, debt: rng.float(0, 300), cash: rng.float(50, 700) }), limit = rng.float(1, 4), best = bestMix(d, { maxLeverage: limit, minCash: 30 });
      const room = Math.max(0, limit * 260 - d.buyer.debt! - 40); expect(best.result.after.debt).toBeLessThanOrEqual(Math.max(limit * 260, d.buyer.debt! + 40) + 1e-6); expect((d.buyer.cash ?? 0) - best.result.funding.cash - best.result.funding.fees).toBeGreaterThanOrEqual(30 - 1e-6);
      for (const c of range(21)) for (const b of range(21 - c)) { const mix = { cash: c / 20, debt: b / 20, stock: Math.max(0, 1 - (c + b) / 20) }; if (mix.debt * 500 > room || mix.cash * 500 + 10 + 0.02 * mix.debt * 500 > d.buyer.cash! - 30) continue; expect(runMerger({ ...d, mix }).years[0].eps).toBeLessThanOrEqual(best.tried[0].eps + 1e-9); }
      expect(badly(best.say)).toEqual([]);
    }
  });
  it('asks for what it needs', () => { expect(() => bestMix(deal(), { maxLeverage: 3 })).toThrow('A limit on leverage needs EBITDA for both companies.'); });
});

describe('tables', () => {
  it('shows premium against stock, and matches the model', () => { const t = accretionTable(deal()); expect(t.cols).toEqual([0, 0.25, 0.5, 0.75, 1]); expect(t.rows).toEqual([0.05, 0.15, 0.25, 0.35, 0.45]); expect(t.at).toEqual([2, 4]); near(t.values[2][4], 0.04); near(t.values[2][0], 0); expect(blockProblems({ type: 'chart', chart: t }, 'table')).toEqual([]); });
  it('turns each dial to where it is told', () => { for (const dial of Object.values(DIALS)) near(dial.get(dial.set(deal({ mix: { cash: 0.5, debt: 0.5 } }), 0.4)), 0.4); near(DIALS.stock.set(deal({ mix: { cash: 0.3, debt: 0.1, stock: 0.6 } }), 0.2).mix.cash!, 0.6); });
  it('looks at a later year', () => near(accretionTable(deal({ synergies: { yearly: 20, reached: [0, 1] } }), { cols: { dial: 'synergies', values: [20] }, rows: { dial: 'premium', values: [0.25] }, year: 2 }).values[0][0], 145 / 62.5 / 2 - 1));
});

describe('who brings what', () => {
  // Values of 2,000 and 400 with net debt of 100 and 50 are 2,550 of business over 255 of EBITDA, so 10x. The target’s 55 is worth 550, less its 50, which is 500 of 2,400
  it('lets each side pay its own lenders before comparing', () => {
    const rows = contribution(runMerger(deal({}, { ebitda: 55, revenue: 400, debt: 60, cash: 10 }, { ebitda: 200, revenue: 1200, debt: 100 }))), at = (m: string) => rows.find((x) => x.metric === m)!;
    expect(rows.map((x) => x.metric)).toEqual(['Revenue', 'EBITDA', 'Net income', 'Market value']); near(at('EBITDA').share, 55 / 255); near(at('EBITDA').fair, 500 / 2400); near(at('Net income').fair, 30 / 130); near(at('Market value').share, 1 / 6); near(at('Revenue').fair, (400 * 2550 / 1600 - 50) / 2400);
  });
  // 20 of synergies are 15 after tax, and 15 forever at 10% is 150. The premium is 100
  it('splits the value, and all of it adds up to what the synergies are worth', () => {
    const at = (mix: MergerInput['mix']) => valueSplit(runMerger(deal({ mix, synergies: { yearly: 20 } })), 0.1), cash = at({ cash: 1 }), stock = at({ stock: 1 });
    near(cash.synergies, 150); near(cash.premium, 100); near(cash.buyer, 50); near(cash.target, 100); near(stock.buyer, 0.8 * 2550 - 2000); near(stock.target, 0.2 * 2550 - 400);
  });
  it('waits for synergies that take time, and lets fees come out of the total', () => { const v = valueSplit(runMerger(deal({ mix: { debt: 0.4, stock: 0.6 }, synergies: { yearly: 20, reached: [0.5, 1] }, fees: { deal: 12 } })), 0.1); near(v.synergies, 7.5 / 1.1 + 150 / 1.1); near(v.buyer + v.target, v.synergies - 12); });
  it('shows an accretive deal that costs the buyer’s shareholders money', () => { const r = runMerger(deal({ mix: { cash: 1 } })); expect(r.years[0].accretion).toBeGreaterThan(0); near(valueSplit(r, 0.1).buyer, -100); });
});

describe('what it says', () => {
  it('walks through a deal step by step', () => {
    const steps = mergerSteps(runMerger(deal({ mix: { cash: 0.2, debt: 0.3, stock: 0.5 }, synergies: { yearly: 20, reached: [0.5, 1] }, writeUps: { intangibles: 100, years: 10 } }))), at = (label: string) => steps.find((s) => s.label === label)!;
    expect(steps.map((s) => s.label)).toEqual(['Offer per share', 'Price', 'How it is paid', 'New shares', 'Synergies', 'Interest lost on cash', 'Interest on new debt', 'Amortization of new intangibles', 'Net income together', 'Shares', 'EPS', 'Accretion']);
    expect(at('Offer per share').math).toBe('$20.00 * (1 + 25%) = $25.00'); expect(at('New shares').say).toBe('At the buyer’s price of $40.00, $250m is 6.25m new shares. Each target share gets 0.3125 of a buyer share and $12.50 in cash.');
    expect(at('Synergies').say).toBe('Synergies of $10m, 50% of the full amount, come in this year. After tax at 25% that is $7.5m.'); expect(at('Net income together')).toMatchObject({ value: 118, math: '$100m + $30m + $7.5m - $3m - $9m - $7.5m = $118m' });
    expect(at('Accretion').say).toBe('EPS goes from $2.00 to $2.10 in year 1, up $0.10, so the deal is 4.9% accretive.');
  });
  it('brings up what matters', () => {
    const said = (d: MergerInput) => mergerNotes(runMerger(d)).map((n) => n.id);
    expect(said(deal({ mix: { cash: 1 } }, {}, { cash: 200 }))).toEqual(['cash']); expect(said(deal())).toEqual(['vote']); expect(said(deal({ offer: { perShare: 120 } }))).toEqual(['control', 'vote']); expect(said(deal({ mix: { debt: 1 } }, { ebitda: 20 }, { ebitda: 80 }))).toEqual(['leverage']);
    expect(said(deal({ writeUps: { intangibles: 100, years: 10 } }))).toEqual(['vote', 'amortization']); expect(said(deal({ offer: { premium: 1 } }, { netIncome: [30, 38, 48] }))).toEqual(['vote', 'one-year']);
  });
  it('writes every sentence by the rules, on 300 random deals', () => {
    const rng = new Rng('words'), bad = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const a = rng.pick([0, 0.25, 1]), b = rng.pick([0, 1]) * (1 - a), side = (): Side & { price: number } => ({ netIncome: rng.chance(0.1) ? -rng.float(1, 50) : rng.float(5, 300), shares: rng.float(5, 200), price: rng.float(5, 100), debt: rng.float(0, 300), cash: rng.float(0, 200), ebitda: rng.float(50, 400) });
      const d: MergerInput = { buyer: side(), target: side(), offer: rng.pick([{ premium: rng.float(-0.05, 0.6) }, { total: rng.float(100, 2000) }]), mix: { cash: a, debt: b, stock: 1 - a - b }, cashRate: 0.035, debtRate: 0.0725, ...(rng.chance(0.5) ? { synergies: { yearly: rng.float(1, 40), reached: [0.5, 1] }, writeUps: { intangibles: rng.float(10, 200), years: rng.int(1, 12), ppe: 18, ppeYears: 8 }, fees: { deal: 8, financing: 0.02 }, refinance: { rate: 0.06 } } : {}) };
      const r = runMerger(d); for (const s of [...badSteps(mergerSteps(r, rng.int(1, 3)), 'steps'), ...[...QUICK_RULES.map((q) => q.test(d).say), ...mergerNotes(r).map((n) => n.say), synergiesToBreakEven(d).say, highestPremium(d)?.say, valueSplit(r, 0.09).say].filter((x) => x !== undefined).flatMap((x) => badly(x))]) bad.add(s);
      near(sum(r.years[0].lines.map((l) => l.after)), r.years[0].netIncome, 1e-9); near(r.ownership.buyer + r.ownership.target, 1, 1e-12);
    }
    for (const s of [...QUICK_RULES.flatMap((q) => [q.rule, q.proof, q.when]), ...RULE_BREAKERS.map((b) => b.say)].flatMap((x) => badly(x))) bad.add(s);
    expect([...bad]).toEqual([]);
  });
  it('refuses what cannot be a deal, in plain words', () => {
    const says = (d: MergerInput): string => { try { runMerger(d); return 'fine'; } catch (e) { return (e as Error).message; } };
    for (const s of [deal({ mix: { stock: 0.5 } }), deal({ mix: { cash: 1.5, stock: -0.5 } }), deal({ mix: { cash: 1 }, cashRate: undefined }), deal({ mix: { debt: 1 }, debtRate: undefined }), deal({}, { price: undefined }), deal({ offer: { perShare: 0 } }), deal({}, { shares: 0 })].map(says)) { expect(s).not.toBe('fine'); expect(badly(s)).toEqual([]); }
  });
});
