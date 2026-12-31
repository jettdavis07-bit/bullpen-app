/** The walk as the drill runner sees it: the right lines, in order, with decoys that really do stay put. */
import { describe, expect, it } from 'vitest';
import { check } from '~/core/check';
import type { FlowLine, FlowTask } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { LINES } from '~/finance/accounts';
import { eventById, EVENTS, flowLines, runningTotal, sampleValues, type EventKind, type FlowOptions, type Values, type Walk } from '~/finance/events';
import { taskProblems } from '../../helpers/task';

const TOTALS = ['is.ebitda', 'is.ebit', 'is.preTax', 'is.netIncome', 'cf.cfo', 'cf.cfi', 'cf.cff', 'cf.change', 'assets', 'claims'];
const long = (id: string) => (id === 'assets' || id === 'claims' ? `bs.${id}` : id);
const ids = (ls: FlowLine[]) => ls.map((l) => l.id);
const task = (e: EventKind, v: Values, stage: number, w: Walk, lines: FlowLine[]): FlowTask => ({ kind: 'flow', prompt: e.ask(v, stage), lines, solution: { answer: w.summary, steps: [{ say: w.say }] } });

/** Every stage that moves something, with fresh numbers. Two stages move nothing on purpose, so there is nothing to fill in. */
const STAGES = EVENTS.flatMap((e) => [0, 1, 2].flatMap((seed) => { const v = sampleValues(e, new Rng(seed)); return e.stages.map((_, stage) => ({ e, v, stage, w: e.walk(v, stage) })); })).filter(({ w }) => Object.keys(w.moves).length);
const depreciation = eventById('depreciation-up').walk({ amount: 10, tax: 0.25 }, 0);

/** What a line is made of, as one string: "+is.netIncome -is.toNci". */
const madeOf = (id: string, stage: number, v: Values, line: string): string | undefined => flowLines(eventById(id).walk(v, stage)).find((l) => l.id === line)!.from?.map(([part, sign]) => `${sign > 0 ? '+' : '-'}${part}`).join(' ');
const start = (id: string): Values => Object.fromEntries(eventById(id).inputs.map((d) => [d.id, d.value]));

describe('lines for a drill', () => {
  it('say what each sum is made of, in lines that are on the page', () => {
    const lease = (line: string) => madeOf('finance-lease', 1, start('finance-lease'), line);
    // EBITDA has no line of its own that moves, and the page leaves out total liabilities and total equity.
    expect(lease('is.ebit')).toBe('+is.ebitda -is.amortization');
    expect(lease('is.netIncome')).toBe('+is.preTax -is.taxCurrent');
    expect(lease('cf.netIncome')).toBe('+is.netIncome');
    expect(lease('cf.change')).toBe('+cf.cfo +cf.cfi +cf.cff');
    expect(lease('bs.cash')).toBe('+cf.change');
    expect(lease('assets')).toBe('+bs.cash +bs.rouAsset');
    expect(lease('claims')).toBe('+bs.leases +bs.retained');
  });
  it('follow profit into retained earnings, after the outside owners and after a dividend', () => {
    expect(madeOf('buys-80-percent', 1, start('buys-80-percent'), 'bs.retained')).toBe('+is.netIncome -is.toNci');
    expect(madeOf('dividend-paid', 0, start('dividend-paid'), 'bs.retained')).toBe('+is.netIncome +cf.dividends');
    // Declared and not paid yet: no line on the page says what came off, so nothing is claimed.
    expect(madeOf('dividend-declared', 0, start('dividend-declared'), 'bs.retained')).toBeUndefined();
  });
  it('make a sound question of every stage of every event', () => {
    const out = STAGES.flatMap(({ e, v, stage, w }, i) => {
      const options: FlowOptions[] = [{}, { ask: 'movers', decoys: 3, rng: new Rng(i), still: e.still?.(v, stage) }];
      return options.flatMap((o) => taskProblems(task(e, v, stage, w, flowLines(w, o)), `${e.id}, stage ${stage}`));
    });
    expect(out).toEqual([]);
  });
  it('make a sound question of a whole story added together', () => {
    const stories = EVENTS.filter((e) => e.stages.length > 1).map((e) => { const v = sampleValues(e, new Rng(5)); return { e, v, w: runningTotal(e, v) }; });
    expect(stories.length).toBeGreaterThan(30);
    expect(stories.flatMap(({ e, v, w }) => taskProblems(task(e, v, 0, w, flowLines(w, { ask: 'movers', decoys: 2, rng: new Rng(2) })), e.id))).toEqual([]);
  });
  it('come in statement order, with every line that moves, the ten totals and a note on each', () => {
    for (const { e, stage, w } of STAGES) {
      const lines = flowLines(w), at = `${e.id}, stage ${stage}`, order = LINES.map((l) => l.id);
      expect(ids(lines).map((id) => order.indexOf(long(id))), at).toEqual(ids(lines).map((id) => order.indexOf(long(id))).sort((a, b) => a - b));
      expect(TOTALS.filter((id) => !ids(lines).includes(id)), at).toEqual([]);
      expect(lines.filter((l) => l.answer !== (w.moves[long(l.id)] ?? 0) || !l.note).map((l) => l.id), at).toEqual([]);
      const total = new Set(LINES.filter((l) => l.total).map((l) => l.id));
      expect(Object.keys(w.moves).filter((id) => !total.has(id) && !ids(lines).includes(id)), at).toEqual([]);
    }
  });
  it('look like this for the most asked question of all', () => {
    expect(flowLines(depreciation).map((l) => [l.label, l.answer])).toEqual([
      ['EBITDA', 0], ['Depreciation', 10], ['EBIT', -10], ['Pre-tax income', -10], ['Taxes (current)', -2.5], ['Net income', -7.5],
      ['Net income', -7.5], ['Depreciation and amortization', 10], ['Cash from operations', 2.5], ['Cash from investing', 0], ['Cash from financing', 0], ['Change in cash', 2.5],
      ['Cash', 2.5], ['PP&E', -10], ['Total assets', -7.5], ['Retained earnings', -7.5], ['Liabilities and equity', -7.5],
    ]);
    expect(flowLines(depreciation).every((l) => l.ask)).toBe(true);
    expect(flowLines(depreciation).find((l) => l.id === 'is.ebitda')!.note).toBe('Nothing above EBITDA changes.');
  });
  it('show gross profit when goods are sold, and the common shareholders’ part when someone else shares the profit', () => {
    expect(ids(flowLines(eventById('inventory-cash').walk({ cost: 100, price: 180, tax: 0.25 }, 1)))).toContain('is.grossProfit');
    expect(ids(flowLines(depreciation))).not.toContain('is.grossProfit');
    const subsidiary = eventById('buys-80-percent').walk({ price: 80, assets: 70, revenue: 60, costs: 40, tax: 0.25 }, 1);
    expect(flowLines(subsidiary).filter((l) => ['is.toNci', 'is.toCommon'].includes(l.id)).map((l) => l.answer)).toEqual([3, 12]);
    expect(ids(flowLines(depreciation))).not.toContain('is.toCommon');
  });
});

describe('what is left blank', () => {
  it('is everything by default, and the movers and decoys when asked for', () => {
    const lines = flowLines(depreciation, { ask: 'movers', decoys: 2, rng: new Rng(1) }), asked = lines.filter((l) => l.ask);
    expect(asked.filter((l) => l.answer === 0)).toHaveLength(2);
    expect(asked.filter((l) => l.answer !== 0).map((l) => long(l.id))).toEqual(Object.keys(depreciation.moves).filter((id) => ids(lines).includes(id) || id === 'bs.assets' || id === 'bs.claims'));
    expect(lines.filter((l) => !l.ask).map((l) => l.id)).toEqual(['is.ebitda', 'cf.cfi', 'cf.cff']);
  });
  it('is exactly the list when there is one, by long or short name, plus any decoys', () => {
    const ask = ['is.netIncome', 'bs.cash', 'bs.ppe', 'bs.debt', 'assets', 'bs.claims'];
    expect(ids(flowLines(depreciation, { ask }).filter((l) => l.ask)).sort()).toEqual(['assets', 'bs.cash', 'bs.debt', 'bs.ppe', 'claims', 'is.netIncome']);
    expect(flowLines(depreciation, { ask, decoys: 1 }).filter((l) => l.ask)).toHaveLength(7);
    expect(() => flowLines(depreciation, { ask: ['bs.cash', 'bs.factory'] })).toThrow(/bs\.factory/);
  });
  it('marks a walk right only when the lines that move are filled in', () => {
    const t = task(eventById('depreciation-up'), { amount: 10, tax: 0.25 }, 0, depreciation, flowLines(depreciation, { ask: ['is.netIncome', 'bs.cash', 'bs.ppe', 'bs.debt'] }));
    expect(check(t, { kind: 'flow', values: { 'is.netIncome': '-7.5', 'bs.cash': '2.5', 'bs.ppe': '-10' } }).right).toBe(true);
    const wrong = check(t, { kind: 'flow', values: { 'is.netIncome': '-7.5', 'bs.cash': '2.5', 'bs.ppe': '-7.5' } });
    expect(wrong.right).toBe(false);
    expect(wrong.marks.find((m) => !m.ok)).toMatchObject({ at: 'bs.ppe', want: '(10)', note: depreciation.why['bs.ppe'] });
  });
});

describe('decoys', () => {
  it('never move, never repeat, and say why they stay put', () => {
    for (const { e, v, stage, w } of STAGES) {
      const plain = new Set(ids(flowLines(w))), extra = flowLines(w, { decoys: 4, rng: new Rng(7), still: e.still?.(v, stage) }).filter((l) => !plain.has(l.id)), at = `${e.id}, stage ${stage}`;
      expect(extra, at).toHaveLength(4);
      expect(extra.filter((l) => l.answer !== 0 || l.total || !l.note || w.moves[l.id]).map((l) => l.id), at).toEqual([]);
    }
  });
  it('start with the lines people expect to move on this event', () => {
    for (const { e, v, stage, w } of STAGES) {
      const still = e.still?.(v, stage) ?? {}, plain = new Set(ids(flowLines(w))), first = Object.keys(still).filter((id) => !plain.has(id));
      const shown = flowLines(w, { decoys: first.length, rng: new Rng(3), still });
      for (const id of first) expect(shown.find((l) => l.id === id)?.note, `${e.id}, stage ${stage}, ${id}`).toBe(still[id]);
    }
  });
  it('depend on the seed and nothing else', () => {
    const pick = (seed: number) => ids(flowLines(depreciation, { decoys: 3, rng: new Rng(seed) })).join();
    expect(pick(1)).toBe(pick(1));
    expect(new Set([1, 2, 3, 4, 5, 6].map(pick)).size).toBeGreaterThan(1);
    expect(ids(flowLines(depreciation, { decoys: 2 }))).toEqual(ids(flowLines(depreciation, { decoys: 2 })));
  });
});
