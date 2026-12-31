/**
 * The first year of a lease, asked hundreds of times. A payment on a lease never comes out even, so the page prints it rounded. Students get from the page to an
 * answer with a calculator from the printed amounts, or in a spreadsheet from the terms of the lease. They keep every decimal, or write each line down with one and
 * go on from there. All of these count.
 */
import { describe, expect, it } from 'vitest';
import { check, perfect } from '~/core/check';
import { build, type Exercise } from '~/core/exercise';
import { drill } from '~/drills/kit';
import { quickDrill, walkDrill, walkTask } from '~/drills/walks';
import { eventById, type Values } from '~/finance/events';

const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);
const amount = (text: string, pattern: RegExp): number => { const m = pattern.exec(text); if (!m) throw Error(`No ${pattern} in: ${text}`); return Number(m[1]); };
const asked = (id: string, about: RegExp, make = walkDrill): Exercise[] => SEEDS.map((seed) => build(make(eventById(id))!, seed)).filter((q) => about.test(q.prompt));
const QUESTIONS = { warehouse: asked('operating-lease', /is one year into/), machine: asked('finance-lease', /In the first year/) };

const same = (x: number): number => x;
/** To a tenth, with halves away from zero, as people round. */
const tenth = (x: number): number => (Math.round((Math.abs(x) + 1e-9) * 10) / 10) * Math.sign(x);
type Lines = Record<string, number>;

/** Every line, from what the page says. `keep` is what the student writes down after each step, and `exact` is for whoever works the payments out again from the terms. */
function byHand(prompt: string, keep: (x: number) => number, exact = false): Lines {
  const opening = amount(prompt, /went on the books at \$([\d.]+)m/), tax = amount(prompt, /(?:tax rate is|books, at) ([\d.]+)%/) / 100;
  if (/operating lease/.test(prompt)) {
    const rent = amount(prompt, /pays \$([\d.]+)m of rent/), rate = amount(prompt, /using an? ([\d.]+)% rate/) / 100, years = amount(prompt, /into an? (\d+)-year/);
    let worth = 0;
    for (let i = 1; i <= years; i++) worth += rent / (1 + rate) ** i;
    expect(tenth(worth)).toBeCloseTo(opening, 6);
    const interest = keep((exact ? worth : opening) * rate), down = keep(rent - interest), saved = keep(rent * tax), profit = keep(saved - rent), total = keep(profit - down);
    return {
      'is.sga': rent, 'is.ebitda': -rent, 'is.ebit': -rent, 'is.preTax': -rent, 'is.taxCurrent': -saved, 'is.netIncome': profit, 'cf.netIncome': profit, 'cf.cfo': profit, 'cf.change': profit,
      'bs.cash': profit, 'bs.rouAsset': -down, assets: total, 'bs.leases': -down, 'bs.retained': profit, claims: total,
    };
  }
  const life = amount(prompt, /^An? (\d+)-year/), printed = amount(prompt, /pays \$([\d.]+)m at the end/), interest = amount(prompt, /first year \$([\d.]+)m of that/), rate = interest / opening;
  const level = (opening * rate) / (1 - 1 / (1 + rate) ** life);
  expect(tenth(level)).toBeCloseTo(printed, 6);
  const used = keep(opening / life), pre = keep(-used - interest), saved = keep(-pre * tax), profit = keep(pre + saved), cfo = keep(profit + used), down = keep((exact ? level : printed) - interest), cash = keep(cfo - down);
  return {
    'is.amortization': used, 'is.ebit': -used, 'is.interestExpense': interest, 'is.preTax': pre, 'is.taxCurrent': -saved, 'is.netIncome': profit, 'cf.netIncome': profit, 'cf.da': used, 'cf.cfo': cfo,
    'cf.debtRepaid': -down, 'cf.cff': -down, 'cf.change': cash, 'bs.cash': cash, 'bs.rouAsset': -used, assets: keep(cash - used), 'bs.leases': -down, 'bs.retained': profit, claims: keep(profit - down),
  };
}

/** On paper, with the tax from a calculator that still has every decimal: -9.142857 is written down as -9.1, 40% of it as -3.7, and net income as -5.4. */
function onPaper(prompt: string, exact: boolean): Lines {
  const all = byHand(prompt, same, exact), used = tenth(all['is.amortization'] ?? 0), pre = tenth(all['is.preTax']), saved = tenth(-all['is.taxCurrent']), profit = tenth(pre + saved);
  if (!used) { const down = tenth(-all['bs.leases']), total = tenth(profit - down); return { ...all, 'is.taxCurrent': -saved, 'is.netIncome': profit, 'cf.netIncome': profit, 'cf.cfo': profit, 'cf.change': profit, 'bs.cash': profit, 'bs.rouAsset': -down, assets: total, 'bs.leases': -down, 'bs.retained': profit, claims: total }; }
  const down = tenth(-all['cf.debtRepaid']), cfo = tenth(profit + used), cash = tenth(cfo - down);
  return { ...byHand(prompt, tenth, exact), 'is.taxCurrent': -saved, 'is.netIncome': profit, 'cf.netIncome': profit, 'cf.cfo': cfo, 'cf.change': cash, 'bs.cash': cash, assets: tenth(cash - used), 'bs.retained': profit, claims: tenth(profit - down) };
}

const WAYS: [name: string, lines: (prompt: string) => Lines, write: (x: number) => string][] = [
  ['with a calculator, from the amounts on the page', (p) => byHand(p, same), String],
  ['with a calculator, and rounded at the end', (p) => byHand(p, same), (x) => tenth(x).toFixed(1)],
  ['line by line, each to a tenth', (p) => byHand(p, tenth), (x) => tenth(x).toFixed(1)],
  ['in a spreadsheet, from the terms of the lease', (p) => byHand(p, same, true), String],
  ['in a spreadsheet, and rounded at the end', (p) => byHand(p, same, true), (x) => tenth(x).toFixed(1)],
  ['in a spreadsheet with every line rounded to a tenth', (p) => byHand(p, tenth, true), (x) => tenth(x).toFixed(1)],
  ['on paper, with the tax from a calculator', (p) => onPaper(p, false), (x) => tenth(x).toFixed(1)],
  ['on paper from the terms of the lease, with the tax from a calculator', (p) => onPaper(p, true), (x) => tenth(x).toFixed(1)],
];

/** Answers to these questions that are right and do not count. */
function refusedBy(questions: Exercise[], lines: (prompt: string) => Lines, write: (x: number) => string): string[] {
  const refused: string[] = [];
  for (const q of questions) {
    const mine = lines(q.prompt), response = perfect(q);
    if (response.kind !== 'flow' || q.kind !== 'flow') throw Error('Expected the three statements');
    for (const line of q.lines) if (line.ask && line.answer !== 0) { expect(mine, `${line.id} in ${q.prompt}`).toHaveProperty([line.id]); response.values[line.id] = write(mine[line.id]); }
    for (const m of check(q, response).marks) if (!m.ok) refused.push(`${m.at}: ${response.values[m.at]}, wants ${m.want} | ${q.prompt}`);
  }
  return refused;
}

/** The first year with every mix of numbers on the dials, and the tax rates of real interviews. */
function everyMix(id: string): Exercise[] {
  const e = eventById(id), one = (values: Values) => build(drill(`${e.skill}/every-mix`, e.name, [e.level], (rng) => walkTask(e, values, 1, rng)), 1);
  let mixes: Values[] = [{}];
  for (const d of e.inputs) {
    const stops = d.id === 'tax' ? [0.2, 0.25, 0.3, 0.4] : Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => Number((d.min + i * d.step).toFixed(4)));
    mixes = mixes.flatMap((v) => stops.map((x) => ({ ...v, [d.id]: x })));
  }
  return mixes.map(one);
}

describe.each(Object.entries(QUESTIONS))('the first year of a lease on a %s', (_, questions) => {
  it('is asked often enough here, with many different numbers', () => {
    expect(questions.length).toBeGreaterThan(150);
    expect(new Set(questions.map((q) => q.prompt)).size).toBeGreaterThan(40);
  });

  it.each(WAYS)('counts when it is worked out %s', (_, lines, write) => { expect(refusedBy(questions, lines, write)).toEqual([]); });

  it('shows sums that are true as printed', () => {
    for (const q of questions) {
      if (q.kind !== 'flow') throw Error('Expected the three statements');
      const mine = byHand(q.prompt, tenth);
      for (const line of q.lines) if (line.id in mine) expect([q.prompt, line.id, tenth(line.answer)]).toEqual([q.prompt, line.id, mine[line.id]]);
    }
  });

  it('refuses the wrong sign, and a tenth and a half too much', () => {
    for (const q of questions) {
      if (q.kind !== 'flow') throw Error('Expected the three statements');
      for (const line of q.lines) {
        if (!line.ask || Math.abs(line.answer) < 0.2) continue;
        for (const wrong of [-line.answer, line.answer * 1.02 + Math.sign(line.answer) * 0.15]) {
          const response = perfect(q);
          if (response.kind !== 'flow') throw Error('Expected the three statements');
          response.values[line.id] = String(wrong);
          expect(check(q, response).marks.find((m) => m.at === line.id), `${line.id} ${wrong} in ${q.prompt}`).toMatchObject({ ok: false });
        }
      }
    }
  });
});

// A drill draws a few of these mixes. A right answer that is refused in one of the others would only wait for its day.
it.each([['operating-lease', 1920], ['finance-lease', 784]] as const)('counts all of these ways for every mix of numbers in a year of the %s', (id, count) => {
  const questions = everyMix(id);
  expect(new Set(questions.map((q) => q.prompt)).size).toBe(count);
  for (const [name, lines, write] of WAYS) expect(refusedBy(questions, lines, write), name).toEqual([]);
});

it('counts all of these ways in the short question as well, which asks for profit and cash', () => {
  const questions = asked('finance-lease', /In the first year/, (e) => quickDrill(e)!), refused: string[] = [];
  expect(questions.length).toBeGreaterThan(150);
  for (const q of questions) for (const [name, lines, write] of WAYS) {
    const mine = lines(q.prompt), response = perfect(q);
    if (response.kind !== 'number') throw Error('Expected two numbers');
    response.values = { ni: write(mine['is.netIncome']), cash: write(mine['bs.cash']) };
    for (const m of check(q, response).marks) if (!m.ok) refused.push(`${name}: ${m.at} ${response.values[m.at]}, wants ${m.want} | ${q.prompt}`);
  }
  expect(refused).toEqual([]);
});

it('keeps every decimal in the books, whatever the page says', () => {
  // 50 x 6% / (1 - 1 / 1.06^4) = 14.42957462, and 15 x (1 - 1 / 1.09^5) / 9% = 58.34476895.
  const machine = eventById('finance-lease').walk({ value: 50, rate: 0.06, life: 4, tax: 0.25 }, 1).moves, warehouse = eventById('operating-lease').walk({ rent: 15, years: 5, rate: 0.09, tax: 0.25 }, 0).moves;
  expect(machine['cf.debtRepaid']).toBeCloseTo(-11.42957462, 7);
  expect(machine['bs.cash']).toBeCloseTo(-10.55457462, 7);
  expect(warehouse['bs.leases']).toBeCloseTo(58.34476895, 7);
});
