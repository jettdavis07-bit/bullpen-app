/**
 * Every event of the accounting engine, with any numbers its dials allow, answered by somebody who writes each line down to one decimal and adds up what is
 * written. No sum on such a page is wrong, so none may be refused. The reference here adds up the statements itself, without the engine.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build } from '~/core/exercise';
import { Rng } from '~/core/rng';
import { drill } from '~/drills/kit';
import { movingStages, walkTask } from '~/drills/walks';
import { EVENTS, type EventKind, type Values } from '~/finance/events';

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
});
