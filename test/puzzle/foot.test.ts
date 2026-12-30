import { describe, expect, it } from 'vitest';
import { afterFoot, gapAcross, gapDown, makeFoot, missesFoot, replyFoot, scoreFoot, type Foot } from '~/puzzle/foot';
import { problems } from '../helpers/text';

const all = Array.from({ length: 400 }, (_, i) => makeFoot(31 + i * 104_729));
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const column = (f: Foot, c: number) => f.cells.map((r) => r[c]);
/** "Across: 12 + 30 = 42, and the page says 45": adds it up again. */
function honest(text: string): void {
  const sums = [...text.matchAll(/([\d,]+(?: \+ [\d,]+)+) = ([\d,]+)/g)];
  expect(sums.length).toBeGreaterThan(0);
  for (const [, parts, sum] of sums) expect(total(parts.split(' + ').map((x) => Number(x.replace(/,/g, ''))))).toBe(Number(sum.replace(/,/g, '')));
}

describe('one of these numbers is wrong', () => {
  it('has one wrong number, where the only bad row crosses the only bad column', () => {
    for (const f of all) {
      const [r, c] = f.at, side = f.cols.length - 1, end = f.rows.length - 1;
      expect(f.cells.map((row, i) => (total(row.slice(0, side)) === row[side] ? -1 : i)).filter((i) => i >= 0)).toEqual([r]);
      expect(f.cols.map((_, j) => (total(column(f, j).slice(0, end)) === column(f, j)[end] ? -1 : j)).filter((j) => j >= 0)).toEqual([c]);
      expect(gapAcross(f, r)).not.toBe(0); expect(gapDown(f, c)).not.toBe(0);
    }
  });

  it('ties everywhere once that number is put right', () => {
    for (const f of all) {
      const [r, c] = f.at, cells = f.cells.map((row, i) => row.map((x, j) => (i === r && j === c ? f.right : x))), fixed = { ...f, cells };
      expect(f.rows.map((_, i) => gapAcross(fixed, i)).every((g) => g === 0)).toBe(true);
      expect(f.cols.map((_, j) => gapDown(fixed, j)).every((g) => g === 0)).toBe(true);
      expect(cells.flat().every((x) => Number.isInteger(x) && x > 0)).toBe(true);
    }
  });

  it('names the slip that was made', () => {
    const seen = new Set<string>();
    for (const f of all) {
      const [r, c] = f.at, wrong = f.cells[r][c], off = Math.abs(wrong - f.right), a = String(wrong), b = String(f.right);
      seen.add(f.slip);
      if (f.slip === 'swapped') { expect([...a].sort()).toEqual([...b].sort()); expect(off % 9).toBe(0); expect([...a].filter((x, i) => x !== b[i])).toHaveLength(2); } else expect(off % 9).not.toBe(0);
      if (f.slip === 'next-key') { expect(a).toHaveLength(b.length); expect([...a].filter((x, i) => x !== b[i])).toHaveLength(1); }
      if (f.slip === 'line-above') expect(wrong).toBe(f.cells[r - 1][c]);
      if (f.slip === 'one-short') { expect(r).toBe(f.rows.length - 1); expect(f.right - wrong).toBe(f.cells[r - 1][c]); }
    }
    expect([...seen].sort()).toEqual(['line-above', 'next-key', 'one-short', 'swapped']);
  });

  it('answers every cell that is fine with sums that are right', () => {
    for (const f of all.slice(0, 60)) f.cells.forEach((row, i) => row.forEach((_, j) => {
      if (i === f.at[0] && j === f.at[1]) return;
      const say = replyFoot(f, [i, j]);
      honest(say); expect(problems(say)).toEqual([]);
      if (i === f.at[0]) expect(say).toContain('right row'); else if (j === f.at[1]) expect(say).toContain('right column'); else expect(say).toContain('This one ties');
    }));
  });

  it('explains itself with true sums, and is right about the last digits', () => {
    for (const f of all) {
      const { sums, how, trick } = afterFoot(f), [r, c] = f.at, side = f.cols.length - 1;
      sums.forEach(honest);
      for (const s of sums) expect(s).toContain('and the page says');
      expect(how).toContain(f.slip === 'one-short' ? f.rows[r - 1] : f.slip === 'line-above' ? String(f.cells[r][c]) : f.right.toLocaleString('en-US'));
      const fits = total(f.cells[r].slice(0, side)) % 10 === f.cells[r][side] % 10;
      expect(trick.startsWith('A quick way')).toBe(!fits);
      for (const s of [how, trick]) expect(problems(s)).toEqual([]);
    }
  });

  it('scores the first try, the second, and a wrong correction', () => {
    expect([scoreFoot(0, 0), scoreFoot(1, 0), scoreFoot(1, 1), scoreFoot(9, 0)]).toEqual([1, 0.75, 0.65, 0.2]);
    expect([missesFoot(0), missesFoot(1), missesFoot(3)]).toEqual(['at the first try', 'after 1 number that was fine', 'after 3 numbers that were fine']);
  });
});
