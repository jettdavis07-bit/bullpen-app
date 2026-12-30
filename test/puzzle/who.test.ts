import { beforeAll, describe, expect, it } from 'vitest';
import { last } from '~/core/num';
import { industryOf } from '~/finance/company';
import { afterWho, CLUES, makeWho, OPEN, replyTo, ruledOut, scoreWho, sideBySide, type Who } from '~/puzzle/who';
import { problems } from '../helpers/text';

let all: Who[] = [];
beforeAll(() => { all = Array.from({ length: 40 }, (_, i) => makeWho(1000 + i * 7919)); });
const OTHERS = [0, 1, 2, 3, 4, 5];
const wrongOnes = (w: Who): number[] => OTHERS.filter((i) => i !== w.answer);

describe('which business is this', () => {
  it('shows six companies from six industries, and the same ones every time', () => {
    for (const w of all) {
      expect(w.companies).toHaveLength(6);
      expect(new Set(w.companies.map((c) => industryOf(c).name)).size).toBe(6);
      expect(new Set(w.companies.map((c) => c.name)).size).toBe(6);
      expect(new Set(w.clues.map((c) => c.id)).size).toBe(6);
    }
    expect(makeWho(1000)).toEqual(all[0]);
  });

  it('asks about every industry sooner or later', () => { expect(new Set(all.map((w) => industryOf(w.companies[w.answer]).name)).size).toBeGreaterThanOrEqual(8); });

  it('prints lines that are true of the company, worked out again from its statements', () => {
    for (const w of all) {
      const c = w.companies[w.answer], now = last(c.history), before = c.history[c.history.length - 2], sales = now.is.revenue, pct = (x: number) => `${Math.round((100 * x) / sales)}%`;
      const mean = (f: (y: typeof now) => number): number => (f(now) + f(before)) / 2;
      for (const k of w.clues) {
        if (k.id === 'gross') expect(k.text).toBe(pct(sales - now.is.cogs));
        if (k.id === 'plant' && k.text !== 'none' && !k.text.startsWith('under')) expect(k.text).toBe(`${pct(now.bs.ppe)} of a year’s sales`);
        if (k.id === 'heads' && !k.text.endsWith('m')) expect(k.text).toBe(`$${Math.round((sales * 1000) / c.employees)},000`);
        // Days are out of 365, and it must be one of the two usual ways: on the balance at the end, or on the average of the year.
        if (k.id === 'owed' && k.text !== 'none') expect([now.bs.receivables, mean((y) => y.bs.receivables)].map((x) => Math.round((x / sales) * 365))).toContain(Number(k.text.split(' ')[0]));
        if (k.id === 'stock' && k.text !== 'none') expect([now.bs.inventory, mean((y) => y.bs.inventory)].map((x) => Math.round((x / now.is.cogs) * 365))).toContain(Number(k.text.split(' ')[0]));
      }
    }
  });

  it('can always be settled: every other company clashes with at least one line, and with two nearly always', () => {
    for (const w of all) expect(ruledOut(w, 6)).toEqual(wrongOnes(w));
  });

  it('does not give itself away with the first two lines', () => {
    const open = all.map((w) => 5 - ruledOut(w, OPEN).length);
    expect(open.filter((n) => n >= 2).length / all.length).toBeGreaterThan(0.85);
  });

  it('answers a wrong guess with two numbers that stand in the table', () => {
    for (const w of all) {
      const rows = sideBySide(w);
      expect(rows.map((r) => r.cells[w.answer])).toEqual(w.clues.map((c) => c.text.replace(/ of (sales|a year’s sales)$/, '')));
      for (const i of wrongOnes(w)) {
        const say = replyTo(w, i, 6);
        expect(say).toContain(w.companies[i].name);
        expect(rows.some((r) => [i, w.answer].every((j) => r.cells[j] === 'none' || say!.includes(r.cells[j]))), `${say}`).toBe(true);
        expect(problems(say!)).toEqual([]);
      }
    }
  });

  it('does not pretend to know better while the page cannot tell', () => {
    for (const w of all) for (const i of wrongOnes(w)) if (ruledOut(w, OPEN).includes(i)) expect(replyTo(w, i, OPEN)).not.toBeNull();
    expect(all.some((w) => wrongOnes(w).some((i) => replyTo(w, i, OPEN) === null))).toBe(true);
  });

  it('says what settled it, with a count that is right', () => {
    const WORDS = ['none', 'one', 'two', 'three', 'four'];
    for (const w of all) {
      const { settled, about } = afterWho(w), most = Math.max(...w.clues.map((_, i) => { const only: Who = { ...w, clues: [w.clues[i]] }; return ruledOut(only, 1).length; }));
      if (most === 5) expect(settled).toContain('None of the other five');
      else expect(settled).toContain(`It rules out ${WORDS[most]} of the other five`);
      expect(problems(settled)).toEqual([]);
      expect(about.length).toBeGreaterThan(80);
    }
  });

  it('scores the lines and the wrong guesses', () => {
    expect([scoreWho(2, 0), scoreWho(4, 0), scoreWho(3, 1), scoreWho(6, 3)].map((x) => Math.round(x * 100))).toEqual([100, 80, 75, 20]);
  });

  it('has a sentence for a company with nothing on a line', () => {
    for (const k of CLUES) { const [a, b] = [k.tell('Alder', 'none', '12%'), k.tell('Alder', '12%', 'none')]; if (['owed', 'stock', 'ahead', 'research'].includes(k.id)) expect(`${a} ${b}`).not.toContain('none of'); expect(problems(`${a} ${b}`)).toEqual([]); }
  });
});
