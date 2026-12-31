/** Every event, every stage, over the whole range of its dials: the statements tie, every line that moves is explained, and the words agree with the numbers. */
import { describe, expect, it } from 'vitest';
import { close } from '~/core/check';
import { fmt } from '~/core/fmt';
import { readNumber } from '~/core/parse';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { SKILLS } from '~/core/skills';
import { isLine, lineInfo, LINES, type Line } from '~/finance/accounts';
import { addWalks, applyTo, audit, eventById, EVENTS, flowLines, GROUPS, runningTotal, sampleValues, settle, startValues, type EventKind, type Values } from '~/finance/events';
import type { Walk } from '~/finance/walk';
import { problems } from '../../helpers/text';
import { BEFORE, claimsIn, falseClaims, falseDenials, spread, three, YEAR } from './helpers';

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const words = (s: string) => text(s).trim().split(/\s+/).length;

interface Case { e: EventKind; v: Values; stage: number; w: Walk }
/** Every event at every stage, for a spread of values that takes in every corner of its dials. */
const CASES: Case[] = EVENTS.flatMap((e) => spread(e, 24).flatMap((v) => e.stages.map((_, stage) => ({ e, v, stage, w: e.walk(v, stage) }))));

/** Runs a check on every case and lists what is wrong, a few lines per event. */
function every(look: (x: Case) => string[]): string[] {
  const out = new Map<string, string[]>();
  for (const c of CASES) {
    const found = out.get(c.e.id) ?? [];
    if (found.length < 4) out.set(c.e.id, [...found, ...look(c).map((s) => `${c.e.id}, stage ${c.stage}, ${JSON.stringify(c.v)}: ${s}`)].slice(0, 4));
  }
  return [...out.values()].flat();
}

describe('the library', () => {
  it('has at least 70 events in groups, each with its own id and name', () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(70);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    expect(new Set(EVENTS.map((e) => e.name)).size).toBe(EVENTS.length);
    for (const g of GROUPS) expect(EVENTS.filter((e) => e.group === g).length, g).toBeGreaterThanOrEqual(3);
    for (const level of [1, 2, 3]) expect(EVENTS.filter((e) => e.level === level).length, `level ${level}`).toBeGreaterThanOrEqual(12);
  });
  it('files every event under a real skill', () => {
    const skills = new Set<string>(SKILLS.map((s) => s.id));
    for (const e of EVENTS) expect(skills.has(e.skill), e.id).toBe(true);
  });
  it('finds events by id and says so when there is none', () => {
    expect(eventById('depreciation-up').name).toBe('Depreciation goes up');
    expect(() => eventById('no-such-event')).toThrow(/no-such-event/);
  });
  it('has dials that make sense', () => {
    for (const e of EVENTS) for (const d of e.inputs) {
      const at = `${e.id} ${d.id}`, onStep = (x: number) => near((x - d.min) / d.step, Math.round((x - d.min) / d.step));
      expect(d.min < d.max && d.step > 0, at).toBe(true);
      expect(d.value >= d.min && d.value <= d.max, at).toBe(true);
      expect(onStep(d.value) && onStep(d.max), at).toBe(true);
      expect(problems(d.label, at)).toEqual([]);
      expect(d.unit === 'pct' ? d.max <= 1 : true, at).toBe(true);
      for (let x = d.min; x < d.max + d.step / 2; x += d.step) expect(near(readNumber(fmt(x, d.unit, { decimals: d.decimals }), d.unit)!, x), `${at} at ${x}`).toBe(true);
    }
    for (const e of EVENTS) expect(new Set(e.inputs.map((d) => d.id)).size, e.id).toBe(e.inputs.length);
  });
  it('has no dead dials: turning one changes the numbers, unless the point is that it should not', () => {
    const idle = EVENTS.flatMap((e) => e.inputs.filter((d) => {
      const at = (x: number) => { const v = { ...startValues(e), [d.id]: x }; return e.stages.map((_, i) => e.walk(v, i).moves); };
      return JSON.stringify(at(d.min)) === JSON.stringify(at(d.max));
    }).map((d) => `${e.id} ${d.id}`));
    // Tax does nothing for a cost that is not deductible, a credit is worth the same at any rate, and shares sold by early investors are not the company's.
    expect(idle).toEqual(['goodwill-write-down tax', 'ipo secondary', 'fine-not-deductible tax', 'tax-credit tax', 'deal-fees tax']);
    for (const at of idle) { const [id, dial] = at.split(' '), e = eventById(id), d = e.inputs.find((x) => x.id === dial)!; expect(e.ask({ ...startValues(e), [dial]: d.min }, 0), at).not.toBe(e.ask({ ...startValues(e), [dial]: d.max }, 0)); }
  });
  it('names every stage of a story, and leaves the name off when there is only one', () => {
    for (const e of EVENTS) {
      if (e.stages.length === 1) expect(e.stages, e.id).toEqual(['']);
      else for (const s of e.stages) expect(problems(s, `${e.id} stage`)).toEqual([]);
      expect(() => e.walk(startValues(e), e.stages.length), e.id).toThrow();
    }
  });
});

describe('the numbers, over the whole range of every dial', () => {
  it('balances: assets change by as much as liabilities and equity', () => {
    expect(every(({ w }) => { const { bs } = three(w.moves); return near(bs.assets, bs.claims) ? [] : [`assets ${bs.assets}, claims ${bs.claims}`]; })).toEqual([]);
  });
  it('explains the cash: the cash flow statement ends at the change in cash', () => {
    expect(every(({ w }) => { const { bs, cf } = three(w.moves); return near(cf.change, bs.cash) ? [] : [`cash flow ${cf.change}, cash ${bs.cash}`]; })).toEqual([]);
  });
  it('carries net income into retained earnings, less dividends', () => {
    expect(every(({ e, v, stage, w }) => {
      const { is, bs } = three(w.moves), dividends = e.entry(v, stage).postings.filter((p) => p.account === 'retained').reduce((a, p) => a + p.amount, 0);
      const out = near(bs.retained, is.netIncome - is.toNci - dividends) ? [] : [`retained earnings ${bs.retained}, net income ${is.netIncome}, outside owners ${is.toNci}, dividends ${dividends}`];
      const paid = -(w.moves['cf.dividends'] ?? 0);
      if (e.id !== 'dividend-declared' && !near(paid, dividends)) out.push(`${dividends} of dividends declared and ${paid} paid`);
      return out;
    })).toEqual([]);
  });
  it('shows every total, and each one adds up', () => {
    expect(every(({ e, v, stage, w }) => {
      const t = three(w.moves, e.entry(v, stage).preferredDividend), out: string[] = [];
      for (const part of ['is', 'cf', 'bs'] as const) for (const [field, x] of Object.entries(t[part])) if (!near(x, w.moves[`${part}.${field}`] ?? 0)) out.push(`${part}.${field} is ${w.moves[`${part}.${field}`]} and adds up to ${x}`);
      return out;
    })).toEqual([]);
  });
  it('says the same thing on both statements about net income, depreciation, stock pay, write-downs and deferred tax', () => {
    expect(every(({ w }) => {
      const { is, cf } = three(w.moves);
      const pairs: [string, number, number][] = [['net income', cf.netIncome, is.netIncome], ['D&A', cf.da, is.depreciation + is.amortization], ['stock pay', cf.stockComp, is.stockComp], ['write-downs', cf.writeDowns, is.writeDowns], ['deferred tax', cf.deferredTax, is.taxDeferred]];
      return pairs.filter(([, a, b]) => !near(a, b)).map(([what, a, b]) => `${what}: ${a} and ${b}`);
    })).toEqual([]);
  });
  it('moves working capital the same way on the cash flow statement and the balance sheet, except when it came or went without running through operations', () => {
    // Bills for equipment, goods that arrive or leave with a whole business, goods written off, and promises that are not everyday bills.
    const outside = new Set(['equipment-unpaid', 'dividend-declared', 'buy-company-cash', 'earnout', 'sell-division', 'inventory-write-down']);
    expect(every(({ e, w }) => {
      const { cf, bs } = three(w.moves);
      if (outside.has(e.id)) return [];
      const uses = (['receivables', 'inventory', 'prepaid'] as const).filter((f) => !near(cf[f], -bs[f])), gives = (['payables', 'accrued', 'deferredRevenue', 'taxesPayable'] as const).filter((f) => !near(cf[f], bs[f]));
      return [...uses, ...gives].map((f) => `${f}: cash flow ${cf[f]}, balance sheet ${bs[f]}`);
    })).toEqual([]);
  });
  it('agrees with the bookkeeper’s ledger, account by account', () => {
    expect(every(({ e, v, stage, w }) => {
      const { ledger } = settle(e.entry(v, stage)), out: string[] = [];
      const total = (id: string) => ledger.filter((p) => p.account === id).reduce((a, p) => a + p.amount, 0);
      if (!near(ledger.reduce((a, p) => a + p.amount, 0), 0)) out.push('debits and credits differ');
      for (const id of ['cash', 'receivables', 'inventory', 'prepaid', 'ppe', 'rouAsset', 'intangibles', 'goodwill', 'investments', 'dta']) if (!near(total(id), w.moves[`bs.${id}`] ?? 0)) out.push(id);
      for (const id of ['payables', 'accrued', 'deferredRevenue', 'taxesPayable', 'revolver', 'debt', 'leases', 'dtl', 'preferred', 'commonStock']) if (!near(-total(id), w.moves[`bs.${id}`] ?? 0)) out.push(id);
      for (const id of ['cogs', 'sga', 'rd', 'stockComp', 'depreciation', 'amortization', 'writeDowns', 'interestExpense', 'taxCurrent', 'taxDeferred']) if (!near(total(id), w.moves[`is.${id}`] ?? 0)) out.push(id);
      for (const id of ['revenue', 'interestIncome', 'otherIncome']) if (!near(-total(id), w.moves[`is.${id}`] ?? 0)) out.push(id);
      return out.map((id) => `${id} differs from the ledger`);
    })).toEqual([]);
  });
  it('reports the change in tax expense, and taxes the profit at the stated rate unless the event says otherwise', () => {
    expect(every(({ e, v, stage, w }) => {
      const { is } = three(w.moves), { tax } = e.entry(v, stage), out: string[] = [];
      if (!near(w.tax, is.taxCurrent + is.taxDeferred)) out.push(`tax is ${w.tax}, the lines say ${is.taxCurrent + is.taxDeferred}`);
      if (is.preTax && 'tax' in v && (typeof tax === 'object' ? tax.rate : tax) !== v.tax) out.push('does not use its tax dial');
      if (typeof tax === 'number' && !near(w.tax, tax * is.preTax)) out.push(`${w.tax} of tax on ${is.preTax} at ${tax}`);
      if (typeof tax === 'object' && tax.gap && !near(w.tax, tax.rate * is.preTax)) out.push(`deferred tax should bring tax expense to ${tax.rate * is.preTax}, and it is ${w.tax}`);
      return out;
    })).toEqual([]);
  });
  it('doubles when every dollar amount doubles, so no amount is buried in an event', () => {
    // The loss-making company always spends $100m, whatever it loses.
    const fixed = new Set(['net-operating-loss is.revenue', 'net-operating-loss is.sga', 'net-operating-loss is.grossProfit']);
    // Lease books hold the amounts the page prints, and rounding twice as much can come out a little differently.
    const rounded = new Set(['operating-lease', 'finance-lease']);
    expect(every(({ e, v, stage, w }) => {
      const dollars = new Set(e.inputs.filter((d) => d.unit === 'usdm' || d.unit === 'ps').map((d) => d.id)), twice = Object.fromEntries(Object.entries(v).map(([id, x]) => [id, dollars.has(id) ? 2 * x : x]));
      const got = e.walk(twice, stage).moves;
      return [...new Set([...Object.keys(w.moves), ...Object.keys(got)])].filter((id) => !fixed.has(`${e.id} ${id}`) && !(rounded.has(e.id) ? Math.abs((got[id] ?? 0) - 2 * (w.moves[id] ?? 0)) < 0.41 : near(got[id] ?? 0, 2 * (w.moves[id] ?? 0)))).map((id) => `${id} goes from ${w.moves[id]} to ${got[id]}`);
    })).toEqual([]);
  });
  it('never lists a line that does not move, or a number that is not one', () => {
    expect(every(({ w }) => Object.entries(w.moves).filter(([id, x]) => !isLine(id) || !Number.isFinite(x) || x === 0).map(([id, x]) => `${id} is ${x}`))).toEqual([]);
  });
  it('keeps every line moving the same way across the range, so a reason never points the wrong way', () => {
    // Totals and cash are left out: their reasons are written from the sign.
    const seen = new Map<string, Set<number>>();
    for (const { e, stage, w } of CASES) for (const [id, x] of Object.entries(w.moves)) if (!lineInfo(id).total && id !== 'bs.cash') { const key = `${e.id}, stage ${stage}: ${id}`; seen.set(key, (seen.get(key) ?? new Set()).add(Math.sign(x))); }
    expect([...seen].filter(([, signs]) => signs.size > 1).map(([key]) => `${key} goes both ways`)).toEqual([]);
  });
});

describe('put through a real company', () => {
  it('leaves statements that still tie, whatever the event', () => {
    expect(audit(BEFORE, YEAR)).toEqual([]);
    expect(every(({ w }) => audit(BEFORE, applyTo(YEAR, w)))).toEqual([]);
  });
  it('ties after a whole story too', () => {
    for (const e of EVENTS) for (const v of spread(e, 5)) {
      const steps = e.stages.map((_, i) => e.walk(v, i)), total = runningTotal(e, v);
      expect(audit(BEFORE, applyTo(YEAR, total)), e.id).toEqual([]);
      const one = steps.reduce((y, w) => applyTo(y, w), YEAR), all = applyTo(YEAR, total);
      expect(Math.abs(one.bs.cash - all.bs.cash) + Math.abs(one.is.netIncome - all.is.netIncome) + Math.abs(one.bs.claims - all.bs.claims), e.id).toBeLessThan(1e-6);
    }
  });
});

describe('the words', () => {
  it('gives a reason for every line that moves, and for no other', () => {
    expect(every(({ w }) => {
      const moves = Object.keys(w.moves).sort().join(), why = Object.keys(w.why).sort().join();
      return moves === why ? [] : [`moves ${moves}; reasons ${why}`];
    })).toEqual([]);
  });
  it('writes cleanly everywhere', () => {
    expect(every(({ e, v, stage, w }) => [
      ...problems(e.ask(v, stage), 'ask'), ...problems(w.say, 'say'), ...problems(w.summary, 'summary'),
      ...Object.entries(w.why).flatMap(([id, s]) => problems(s, `why ${id}`)),
      ...(e.slips?.(v, stage) ?? []).flatMap((s) => problems(s.note, `slip ${s.line}`)),
      ...Object.entries(e.still?.(v, stage) ?? {}).flatMap(([id, s]) => problems(s, `still ${id}`)),
    ])).toEqual([]);
    for (const e of EVENTS) expect([...problems(e.name, e.id), ...problems(e.group, e.id)]).toEqual([]);
  });
  it('says it in 40 to 90 words', () => {
    expect(every(({ w }) => { const n = words(w.say); return n >= 40 && n <= 90 ? [] : [`${n} words`]; })).toEqual([]);
  });
  it('keeps reasons short and uses the numbers', () => {
    expect(every(({ w }) => Object.entries(w.why).flatMap(([id, s]) => [
      ...(words(s) > 45 ? [`${id}: ${words(s)} words`] : []),
      ...(/\d/.test(text(s)) ? [] : [`${id} has no number: ${s}`]),
    ]))).toEqual([]);
  });
  it('ends every sentence, and writes "an $8m" but "a $10m"', () => {
    expect(every(({ e, v, stage, w }) => {
      const all: [string, string][] = [['ask', e.ask(v, stage)], ['say', w.say], ['summary', w.summary], ...Object.entries(w.why), ...(e.slips?.(v, stage) ?? []).map((s): [string, string] => [`slip ${s.line}`, s.note]), ...Object.entries(e.still?.(v, stage) ?? {})];
      return all.flatMap(([at, s]) => [
        ...(/[.?!]$/.test(s) && /^[A-Z$\d]/.test(s) ? [] : [`${at} is not a whole sentence: ${s}`]),
        ...(/\ba \$?(?:8|1[18](?![\d,]))/i.test(s) ? [`${at} needs "an": ${s}`] : []),
        ...(/\ban \$?(?!8|1[18](?![\d,]))\d/i.test(s) ? [`${at} needs "a": ${s}`] : []),
        ...(/\$0m|\b1 (?:years|months|days)\b/.test(s) ? [`${at} has an odd number: ${s}`] : []),
      ]);
    })).toEqual([]);
  });
  it('says where companies report it when our statements keep it on another line', () => {
    const told = (id: Line, said: RegExp, w: Walk) => (!w.moves[id] || said.test(text(w.why[id])) ? [] : [`${id} does not say: ${w.why[id]}`]);
    expect(every(({ e, w }) => [
      ...(w.moves['cf.saleProceeds'] && w.moves['bs.ppe'] < 0 ? told('is.otherIncome', /operating income/, w) : []),
      ...(w.moves['bs.inventory'] ? told('is.writeDowns', /cost of goods sold/, w) : []),
      ...(e.id === 'equity-method' ? told('is.otherIncome', /below income tax/, w) : []),
      ...(e.id === 'bad-debts' ? told('cf.receivables', /line of its own/, w) : []),
    ])).toEqual([]);
  });
  it('never says a line moves when it does not, or by the wrong amount', () => {
    let read = 0;
    expect(every(({ e, v, stage, w }) => [w.say, w.summary, ...Object.values(w.why), ...(e.slips?.(v, stage) ?? []).map((s) => s.note), ...Object.values(e.still?.(v, stage) ?? {})].flatMap((s) => { read += claimsIn(s); return falseClaims(s, w); }))).toEqual([]);
    expect(read).toBeGreaterThan(10000);
  });
  it('never says something did not happen when it did, on any line a drill might ask for', () => {
    const side = (id: string) => LINES.filter((l) => l.part === 'bs' && !l.total && (l.into === 'bs.assets') === (id === 'assets')).map((l) => l.id);
    expect(every(({ e, v, stage, w }) => [
      ...[w.say, ...(e.slips?.(v, stage) ?? []).map((s) => s.note)].flatMap((s) => falseDenials(s, w.moves)),
      ...flowLines(w, { ask: LINES.map((l) => l.id), still: e.still?.(v, stage) }).flatMap(({ id, note = '' }) => [
        ...falseDenials(note, w.moves), ...falseClaims(note, w), ...problems(note, id),
        ...(/one line moves on this side/.test(note) && side(id).filter((l) => w.moves[l]).length !== 1 ? [`${id}: more than one line moves on that side`] : []),
      ].map((s) => `${id}: ${s}`)),
    ])).toEqual([]);
    for (const e of EVENTS) for (const v of spread(e, 5)) {
      const w = runningTotal(e, v);
      expect(flowLines(w, { ask: LINES.map((l) => l.id) }).flatMap(({ note = '' }) => [...falseDenials(note, w.moves), ...falseClaims(note, w)]), e.id).toEqual([]);
    }
  });
});

describe('a story added together', () => {
  it('is explained as carefully as one step', () => {
    const out = EVENTS.filter((e) => e.stages.length > 1).flatMap((e) => spread(e, 10).flatMap((v) => e.stages.slice(1).flatMap((_, i) => {
      const w = runningTotal(e, v, i + 1), n = words(w.say), all = [w.say, w.summary, ...Object.values(w.why)];
      return [
        ...(Object.keys(w.moves).join() === Object.keys(w.why).join() ? [] : ['lines and reasons differ']),
        ...(n >= 40 && n <= 90 ? [] : [`${n} words: ${w.say}`]),
        ...all.flatMap((s) => [...problems(s), ...falseClaims(s, w), ...(/\$0m/.test(s) ? [s] : [])]),
      ].map((s) => `${e.id} to stage ${i + 1}, ${JSON.stringify(v)}: ${s}`);
    })));
    expect(out.slice(0, 8)).toEqual([]);
  });
});

describe('mistakes and decoys', () => {
  it('names real lines, and never a value close enough to be right', () => {
    expect(every(({ e, v, stage, w }) => (e.slips?.(v, stage) ?? []).flatMap((s) => [
      ...(isLine(s.line) ? [] : [`no line ${s.line}`]),
      ...(Number.isFinite(s.value) && !close(s.value, w.moves[s.line] ?? 0, 'usdm') ? [] : [`${s.line} ${s.value} is right`]),
    ]))).toEqual([]);
  });
  it('has at least one mistake to catch on every stage', () => {
    for (const e of EVENTS) e.stages.forEach((_, i) => expect(e.slips?.(startValues(e), i).length, `${e.id}, stage ${i}`).toBeGreaterThan(0));
  });
  it('only calls a line still when it is', () => {
    expect(every(({ e, v, stage, w }) => Object.keys(e.still?.(v, stage) ?? {}).filter((id) => !isLine(id) || w.moves[id]).map((id) => `${id} moves`))).toEqual([]);
  });
});

describe('fresh numbers', () => {
  it('stays on the dials, repeats for the same seed and varies between seeds', () => {
    for (const e of EVENTS) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 12; seed++) {
        const v = sampleValues(e, new Rng(seed));
        expect(sampleValues(e, new Rng(seed))).toEqual(v);
        for (const d of e.inputs) { expect(v[d.id], `${e.id} ${d.id}`).toBeGreaterThanOrEqual(d.min - 1e-9); expect(v[d.id]).toBeLessThanOrEqual(d.max + 1e-9); expect(near((v[d.id] - d.min) / d.step, Math.round((v[d.id] - d.min) / d.step))).toBe(true); }
        seen.add(JSON.stringify(v));
      }
      expect(seen.size, e.id).toBeGreaterThan(3);
    }
  });
  it('mostly comes out in halves and tenths', () => {
    const amounts = EVENTS.flatMap((e) => Array.from({ length: 5 }, (_, seed) => sampleValues(e, new Rng(seed))).flatMap((v) => e.stages.flatMap((_, i) => Object.values(e.walk(v, i).moves))));
    const clean = amounts.filter((x) => near(x * 10, Math.round(x * 10))).length;
    expect(clean / amounts.length).toBeGreaterThan(0.95);
  });
});

it('adds the stages of a story together', () => {
  const e = eventById('inventory-cash'), v = { cost: 100, price: 180, tax: 0.25 }, total = runningTotal(e, v);
  expect(total.moves).toEqual(addWalks(e.walk(v, 0), e.walk(v, 1)).moves);
  expect(total.moves).toMatchObject({ 'is.netIncome': 60, 'bs.cash': 60, 'bs.retained': 60 });
  expect(total.moves['bs.inventory']).toBeUndefined();
});
