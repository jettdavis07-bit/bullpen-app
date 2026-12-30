import { describe, expect, it } from 'vitest';
import { gapIn, hintFor, HOLES, LINES, makeFill, nameOf, RULES, scoreFill, solve, sumFor, type Fill } from '~/puzzle/fill';
import { problems } from '../helpers/text';

const all = Array.from({ length: 60 }, (_, i) => makeFill(5 + i * 15_485_863));
/** Works a printed sum out again: "880 - 446 = 434", "164 / 4 = 41", "41 * 4 = 164". */
function honest(sum: string): number {
  const [left, right] = sum.split(' = ').map((x) => x.replace(/,/g, '')), parts = left.split(' ');
  let x = Number(parts[0]);
  for (let i = 1; i < parts.length; i += 2) { const y = Number(parts[i + 1]); x = parts[i] === '+' ? x + y : parts[i] === '-' ? x - y : parts[i] === '*' ? x * y : x / y; }
  expect(x, sum).toBe(Number(right));
  return x;
}

describe('fill in the statements', () => {
  it('starts from statements that tie, checked line by line without the rules', () => {
    for (const { cells: c } of all) {
      expect(c.revenue - c.cogs - c.sga - c.da - c.interest - c.tax).toBe(c.net);
      expect(c.tax * 4).toBe(c.pretax);
      expect(c.net + c.da - (c.owed1 - c.owed0) - (c.stock1 - c.stock0) + (c.owing1 - c.owing0) + c.capex + c.borrowed + c.dividends).toBe(c.cash1 - c.cash0);
      for (const y of [0, 1]) expect(c[`cash${y}`] + c[`owed${y}`] + c[`stock${y}`] + c[`ppe${y}`]).toBe(c[`owing${y}`] + c[`debt${y}`] + c[`equity${y}`]);
      expect(c.ppe1 - c.ppe0).toBe(-c.capex - c.da);
      expect(c.equity1 - c.equity0).toBe(c.net + c.dividends);
      expect(Object.values(c).every(Number.isInteger)).toBe(true);
      // Something a real company could show.
      expect(Math.min(c.net, c.cash0, c.cash1, c.equity0, c.equity1, c.debt0, c.debt1)).toBeGreaterThan(0);
      expect(c.capex).toBeLessThan(0); expect(c.dividends).toBeLessThan(0);
      for (const r of RULES) expect(gapIn(r, c)).toBe(0);
    }
  });

  it('leaves out eight numbers from all three statements, and every one can be found', () => {
    const longest: number[] = [];
    for (const f of all) {
      expect(f.missing).toHaveLength(HOLES);
      const found = solve(f.missing);
      expect(found.map((x) => x.id).sort()).toEqual([...f.missing].sort());
      // A find may only use what is on the page or was found before it.
      const known = new Set(Object.keys(f.cells).filter((id) => !f.missing.includes(id)));
      let turn = 0, fresh: string[] = [];
      for (const x of found) {
        if (x.turn !== turn) { fresh.forEach((id) => known.add(id)); fresh = []; turn = x.turn; }
        for (const [id] of x.rule.terms) if (id !== x.id) expect(known.has(id), `${x.id} needs ${id}`).toBe(true);
        fresh.push(x.id);
      }
      expect(Math.max(...found.map((x) => x.turn))).toBeGreaterThanOrEqual(2);
      const on = (part: string) => f.missing.filter((id) => (/[01]$/.test(id) ? 'bs' : LINES.find((l) => l.id === id)!.part) === part).length;
      expect(Math.min(on('is'), on('cf'), on('bs'))).toBeGreaterThanOrEqual(2);
      longest.push(Math.max(...found.map((x) => x.turn)));
    }
    // Most have a number that takes three finds or more to reach.
    expect(longest.filter((n) => n >= 3).length / longest.length).toBeGreaterThan(0.8);
  });

  it('shows sums that give the number', () => {
    let copied = 0;
    for (const f of all) for (const x of solve(f.missing)) {
      const sum = sumFor(x, f.cells);
      if (!sum) { copied++; expect(x.rule.terms).toHaveLength(2); expect(f.cells[x.rule.terms[0][0]]).toBe(f.cells[x.rule.terms[1][0]]); } else expect(honest(sum)).toBe(f.cells[x.id]);
      expect(problems(x.rule.say)).toEqual([]);
    }
    expect(copied).toBeGreaterThan(0);
  });

  it('works out a small case the way a person would', () => {
    // Net income and tax are missing. The cash flow statement still shows net income, and tax is a quarter of the line above it.
    expect(solve(['net', 'tax']).map((x) => [x.id, x.turn, x.rule.terms[0][0]])).toEqual([['net', 1, 'cfNet'], ['tax', 1, 'tax']]);
    // With net income gone from both, the change in equity still gives it away: equity grew by net income less dividends.
    expect(solve(['net', 'tax', 'cfNet']).find((x) => x.id === 'net')).toMatchObject({ turn: 1, rule: { terms: [['equity1', 1], ['equity0', 1], ['net', 1], ['dividends', 1]] } });
    // Without that equity either, tax has to come first.
    expect(Object.fromEntries(solve(['net', 'tax', 'cfNet', 'cfo', 'equity1']).map((x) => [x.id, x.turn]))).toEqual({ tax: 1, cfo: 1, equity1: 1, net: 2, cfNet: 2 });
    // Nobody can say how revenue splits when gross profit and cost are both gone with it.
    expect(solve(['revenue', 'cogs'])).toEqual([]);
  });

  it('gives the next number that can be found, and nothing when all are', () => {
    for (const f of all.slice(0, 20)) {
      const found: Record<string, boolean> = {};
      for (let i = 0; i < HOLES; i++) { const h = hintFor(f, found)!; expect(f.missing).toContain(h.id); expect(found[h.id]).toBeUndefined(); expect(h.say.startsWith(`**${nameOf(h.id)}.**`)).toBe(true); expect(problems(h.say)).toEqual([]); found[h.id] = true; }
      expect(hintFor(f, found)).toBeNull();
    }
  });

  it('calls every number by a name of its own', () => {
    const f: Fill = all[0], names = Object.keys(f.cells).map(nameOf);
    expect(new Set(names).size).toBe(names.length);
    expect([nameOf('owed1'), nameOf('cfDa'), nameOf('da'), nameOf('cfo')]).toEqual(['Receivables, this year', 'Depreciation in the cash flow statement', 'Depreciation', 'Cash from operations']);
  });

  it('scores what was right, less a little for hints', () => {
    expect([scoreFill(8, 0), scoreFill(6, 1), scoreFill(0, 3)]).toEqual([1, 0.7, 0.1]);
  });
});
