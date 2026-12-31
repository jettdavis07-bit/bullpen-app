/**
 * Every event of the accounting engine, with any numbers its dials allow, answered by somebody who writes each line down to one decimal and adds up what is
 * written. No sum on such a page is wrong, so none may be refused. The reference here adds up the statements itself, without the engine.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { drill } from '~/drills/kit';
import { movingStages, quickTask, walkTask } from '~/drills/walks';
import { EVENTS, rounded, startValues, type EventKind, type Values } from '~/finance/events';

const TIMES = 60;
type Lines = Record<string, number>;
const tenth = (x: number): number => (Math.round((Math.abs(x) + 1e-9) * 10) / 10) * Math.sign(x);
const draw = (e: EventKind, rng: Rng): Values => Object.fromEntries(e.inputs.map((d) => [d.id, Number((d.id === 'tax' ? rng.pick([0.2, 0.21, 0.25, 0.3, 0.4]) : rng.step(d.min, d.max, d.step)).toFixed(6))]));

const COSTS = ['cogs', 'sga', 'rd', 'stockComp'], LATE = ['depreciation', 'amortization', 'writeDowns'];
const OPERATIONS = ['da', 'stockComp', 'writeDowns', 'deferredTax', 'gains', 'receivables', 'inventory', 'prepaid', 'payables', 'accrued', 'deferredRevenue', 'taxesPayable'];
const INVESTING = ['capex', 'acquisitions', 'saleProceeds'], FINANCING = ['debtIssued', 'debtRepaid', 'stockIssued', 'buybacks', 'dividends'];
const OWNS = ['receivables', 'inventory', 'prepaid', 'ppe', 'rouAsset', 'intangibles', 'goodwill', 'investments', 'dta'], OWES = ['payables', 'accrued', 'deferredRevenue', 'taxesPayable', 'revolver', 'debt', 'leases', 'dtl', 'preferred', 'commonStock'];

/** A page filled in with one decimal, from the lines that are not sums. `m` has them with every decimal. */
function onPaper(m: Lines): Lines {
  const x = (id: string) => tenth(m[id] ?? 0), add = (part: string, ids: string[]) => ids.reduce((a, id) => a + x(`${part}.${id}`), 0), out: Lines = {};
  for (const id of Object.keys(m)) out[id] = x(id);
  const gross = x('is.revenue') - x('is.cogs'), ebitda = x('is.revenue') - add('is', COSTS), ebit = ebitda - add('is', LATE), pre = ebit - x('is.interestExpense') + x('is.interestIncome') + x('is.otherIncome');
  const net = pre - x('is.taxCurrent') - x('is.taxDeferred'), outside = x('is.toNci'), extra = (id: string, exact: number) => tenth((m[id] ?? 0) - exact), exactNet = (m['is.netIncome'] ?? 0) - (m['is.toNci'] ?? 0);
  const cfo = net + add('cf', OPERATIONS), cfi = add('cf', INVESTING), cff = add('cf', FINANCING), cash = cfo + cfi + cff, kept = net - outside + extra('bs.retained', exactNet);
  Object.assign(out, {
    'is.grossProfit': gross, 'is.ebitda': ebitda, 'is.ebit': ebit, 'is.preTax': pre, 'is.netIncome': net, 'is.toCommon': net - outside + extra('is.toCommon', exactNet),
    'cf.netIncome': net, 'cf.cfo': cfo, 'cf.cfi': cfi, 'cf.cff': cff, 'cf.change': cash,
    'bs.cash': cash, 'bs.retained': kept, assets: cash + add('bs', OWNS), claims: add('bs', OWES) + kept + x('bs.nci'),
  });
  return out;
}

describe('a page filled in with one decimal', () => {
  it('counts for every event, whatever the numbers', () => {
    const refused: string[] = [], differs = new Set<string>();
    let pages = 0;
    for (const e of EVENTS) for (const stage of movingStages(e)) for (let i = 0; i < TIMES; i++) {
      const v = draw(e, new Rng(`${e.id}|${stage}|${i}`)), moves = e.walk(v, stage).moves;
      if (!Object.values(moves).some((x) => x)) continue;
      const q = build(drill(`${e.skill}/any`, e.name, [e.level], (rng) => walkTask(e, v, stage, rng)), i + 1), mine = onPaper(moves), response = perfect(q);
      if (q.kind !== 'flow' || response.kind !== 'flow') throw Error('Expected the three statements');
      pages++;
      for (const l of q.lines) if (l.ask) { response.values[l.id] = (mine[l.id] ?? 0).toFixed(1); if (Math.abs(tenth(l.answer) - (mine[l.id] ?? 0)) > 0.05) differs.add(e.id); }
      for (const m of check(q, response).marks) if (!m.ok) refused.push(`${m.at}: ${response.values[m.at]}, wants ${m.want} | ${q.prompt}`);
    }
    expect(pages).toBeGreaterThan(8000);
    expect(differs.size, 'events where a sum on paper differs from the engine').toBeGreaterThan(20);
    expect(refused).toEqual([]);
  });

  it('is what the engine adds up as well, line by line', () => {
    const apart: string[] = []; let lines = 0;
    for (const e of EVENTS) for (const stage of movingStages(e)) for (let i = 0; i < 20; i++) {
      const exact = e.walk(draw(e, new Rng(`${e.id}|${stage}|${i}`)), stage).moves, mine = onPaper(exact), theirs = rounded(exact);
      mine['bs.assets'] = mine.assets; mine['bs.claims'] = mine.claims; delete mine.assets; delete mine.claims;
      for (const id of new Set([...Object.keys(mine), ...Object.keys(theirs)])) if (!/^bs\.(liabilities|equity)$/.test(id)) { lines++; if (Math.abs((mine[id] ?? 0) - (theirs[id] ?? 0)) > 1e-6) apart.push(`${e.id} ${stage} ${id}: ${mine[id]} here, ${theirs[id]} there`); }
      const both = (theirs['bs.liabilities'] ?? 0) + (theirs['bs.equity'] ?? 0); if (Math.abs(both - (theirs['bs.claims'] ?? 0)) > 1e-6) apart.push(`${e.id} ${stage}: liabilities and equity come to ${both}`);
    }
    expect(apart).toEqual([]); expect(lines).toBeGreaterThan(30000);
  });
  it('counts in the short version too, where only net income and cash are asked', () => {
    const refused: string[] = [];
    let pages = 0, differs = 0, far = 0;
    for (const e of EVENTS) for (const stage of movingStages(e)) for (let i = 0; i < TIMES; i++) {
      const v = draw(e, new Rng(`${e.id}|${stage}|${i}`)), exact = e.walk(v, stage).moves, mine = onPaper(exact), ni = mine['is.netIncome'] ?? 0, cash = mine['bs.cash'] ?? 0;
      const q = build(drill(`${e.skill}/any`, e.name, [e.level], () => quickTask(e, v, stage)), i + 1);
      if (q.kind !== 'number') throw Error('Expected two numbers');
      pages++; if (Math.abs(tenth(exact['is.netIncome'] ?? 0) - ni) > 0.05 || Math.abs(tenth(exact['bs.cash'] ?? 0) - cash) > 0.05) differs++;
      far = Math.max(far, Math.abs((exact['is.netIncome'] ?? 0) - ni), Math.abs((exact['bs.cash'] ?? 0) - cash));
      for (const m of check(q, { kind: 'number', values: { ni: ni.toFixed(1), cash: cash.toFixed(1) } }).marks) if (!m.ok) refused.push(`${m.at}: ${(m.at === 'ni' ? ni : cash).toFixed(1)}, wants ${m.want} | ${e.id} ${stage} ${q.prompt}`);
    }
    expect(pages).toBeGreaterThan(8000); expect(differs, 'pages where rounding first gives another tenth').toBeGreaterThan(200); expect(far).toBeLessThan(0.3);
    expect(refused).toEqual([]);
  });
  it('does not count when cash goes down on paper and up in truth', () => {
    // $150m for 7 years at 6%, taxed at 30%: 21.43 is used up and 9 is interest, so income is down 21.3 and cash from operations is up 0.13. Income of -21.4 and 21.3 used up are each close enough, and their sum is not.
    const e = EVENTS.find((x) => x.id === 'finance-lease')!, v = { ...startValues(e), value: 150, life: 7, rate: 0.06, tax: 0.3 }, stage = movingStages(e).find((i) => (e.walk(v, i).moves['is.netIncome'] ?? 0) !== 0)!, moves = e.walk(v, stage).moves;
    expect(moves['is.netIncome']).toBeCloseTo(-21.3, 6); expect(moves['cf.cfo']).toBeCloseTo(150 / 7 - 21.3, 6);
    const q = build(drill('acct.leases/any', '', [3], (rng) => walkTask(e, v, stage, rng)), 1), paper = onPaper(moves);
    const page = (changed: Record<string, string>) => { const r = perfect(q); if (q.kind !== 'flow' || r.kind !== 'flow') throw Error('Expected the three statements'); for (const l of q.lines) if (l.ask) r.values[l.id] = changed[l.id] ?? (paper[l.id] ?? 0).toFixed(1); return check(q, r).marks.filter((m) => !m.ok).map((m) => m.at); };
    expect(page({})).toEqual([]); expect(page({ 'cf.cfo': '-0.1' })).toEqual(['cf.cfo']);
    expect(page({ 'is.netIncome': '-21.4', 'cf.netIncome': '-21.4', 'cf.da': '21.3', 'cf.cfo': '-0.1' })).toEqual(['cf.cfo']);
  });
  it('counts for a lease whose tax and income were rounded apart from each other', () => {
    // $50m for 8 years at 7%, taxed at 25%: 50 / 8 = 6.25 is used up and 50 * 7% = 3.5 is interest, so income is down 9.75 and tax is down 2.4375. Written down first that is 9.8 and 2.4, which leaves 7.4.
    const e = EVENTS.find((x) => x.id === 'finance-lease')!, v = { ...startValues(e), value: 50, life: 8, rate: 0.07, tax: 0.25 }, stage = movingStages(e).find((i) => (e.walk(v, i).moves['is.netIncome'] ?? 0) !== 0)!, task = quickTask(e, v, stage);
    if (task.kind !== 'number') throw Error('Expected two numbers');
    expect(task.fields[0].answer).toBeCloseTo(-7.3, 1);
    const q = build(drill('acct.leases/any', '', [3], () => task), 1), marked = (ni: string) => check(q, { kind: 'number', values: { ni, cash: '0' } }).marks[0].ok;
    expect(['-7.3', '-7.31', '-7.35', '-7.4'].map(marked)).toEqual([true, true, true, true]);
    expect(['-7.2', '-7.5', '-9.8', '-2.4', '7.4'].map(marked)).toEqual([false, false, false, false, false]);
  });
});
