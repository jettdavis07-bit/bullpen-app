/**
 * The sums and the spreadsheet claims inside the desk answers. Each test works the thing out (or acts it out, for formulas that get copied
 * and columns that get inserted) and checks that the answer says the same.
 */
import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { questions as role } from '~/content/questions/desk/role';
import { questions as docs } from '~/content/questions/desk/docs';
import { questions as excel } from '~/content/questions/desk/excel';
import { questions as format } from '~/content/questions/desk/format';
import { questions as email } from '~/content/questions/desk/email';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...role, ...docs, ...excel, ...format, ...email];
const find = (id: string): Question => all.find((q) => q.id === id)!;
const x1 = (v: number): string => v.toFixed(1), n0 = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 0 });

describe('desk.role', () => {
  it('06: a price of $120m on the wrong EBITDA and on the right one', () => {
    const wrong = 12.4, right = 14.2;
    expect(Math.round((right - wrong) * 10) % 9).toBe(0); // two digits swapped
    says(all, 'desk.role-06', { short: [`$${wrong} million`, `$${right} million`], full: ['$120m', `${x1(120 / wrong)} times`, `${x1(120 / right)} times`] });
  });
});

describe('desk.docs', () => {
  it('03: sizing a private company from its headcount', () => says(all, 'desk.docs-03', { follow: ['$200,000 per person', '140 people', `roughly $${(140 * 0.2).toFixed(0)} million`] }));
  it('05: the twenty minutes add up', () => {
    const rows = partOf(find('desk.docs-05'), 'full').split('\n').map((l) => /^(\d+) \| /.exec(l)).filter((m) => m !== null).map((m) => Number(m[1]));
    expect(rows).toHaveLength(6);
    expect(rows.reduce((a, b) => a + b, 0)).toBe(20);
  });
  it('06: the round numbers are close to the real ones', () => { expect(Math.round(51.7 / 10) * 10).toBe(50); expect(Math.round(312 / 100) * 100).toBe(300); });
});

/** Moves a cell address the way a spreadsheet does when a formula is copied: a dollar sign keeps its part where it is. */
function copied(address: string, down: number, right: number): string {
  const m = /^(\$?)([A-Z])(\$?)(\d+)$/.exec(address)!;
  return `${m[1]}${m[1] ? m[2] : String.fromCharCode(m[2].charCodeAt(0) + right)}${m[3]}${m[3] ? m[4] : Number(m[4]) + down}`;
}
describe('desk.excel', () => {
  it('01: where the last number is, and the text that SUM skips', () => {
    const first = 2, count = 2000;
    expect(count - 1960).toBe(40);
    says(all, 'desk.excel-01', { ask: [n0(count)], short: [`start in row ${first}`, `row ${n0(first + count - 1)}`], follow: ['If COUNT says 1,960, then 40 of them are text'] });
  });
  it('02: the four ways to write an address, copied one down and one right', () => {
    const full = partOf(find('desk.excel-02'), 'full');
    for (const [from, to] of [['B5', 'C6'], ['$B5', '$B6'], ['B$5', 'C$5'], ['$B$5', '$B$5']]) { expect(copied(from, 1, 1)).toBe(to); expect(full).toContain(`${from} | ${to} |`); }
    // =$A2*B$1 written once in B2 and copied over a table: volumes down column A, prices across row 1.
    const volume: Record<number, number> = { 2: 10, 3: 20, 4: 30 }, price: Record<string, number> = { B: 5, C: 6, D: 7 };
    for (let d = 0; d < 3; d++) for (let r = 0; r < 3; r++) {
      const a = copied('$A2', d, r), b = copied('B$1', d, r);
      expect(a).toBe(`$A${2 + d}`); expect(b).toBe(`${'BCD'[r]}$1`);
      expect(volume[Number(a.slice(2))] * price[b[0]]).toBe([10, 20, 30][d] * [5, 6, 7][r]);
    }
    says(all, 'desk.excel-02', { full: ['=$A2*B$1'], short: ['B5 becomes B6, then B7', 'the next row would use C2'] });
    expect([copied('B5', 1, 0), copied('B5', 2, 0), copied('C1', 1, 0)]).toEqual(['B6', 'B7', 'C2']);
  });
  it('03: a column is inserted, and the fourth one is now sales', () => {
    const before = ['name', 'ticker', 'sales', 'EBITDA'], after = [...before.slice(0, 2), 'new', ...before.slice(2)];
    expect(before[4 - 1]).toBe('EBITDA'); expect(after[4 - 1]).toBe('sales'); expect('ABCDE'[after.indexOf('EBITDA')]).toBe('E');
    says(all, 'desk.excel-03', { full: ['EBITDA moves to column E', 'the fourth column is now sales', 'A2:D20, 4, FALSE', 'D2:D20, MATCH("Alder", A2:A20, 0)'] });
  });
  it('04: what the size of a gap tells you', () => {
    const lines = [40, 25, 64, 9], right = 40 + 25 + 46 - 9;
    expect(40 + 25 + 46 + 9 - right).toBe(18);          // the $9m line added instead of taken away
    expect(lines[2] - 46).toBe(18); expect(18 % 9).toBe(0); // 64 typed for 46
    for (let a = 1; a < 10; a++) for (let b = 0; b < 10; b++) expect(Math.abs(10 * a + b - (10 * b + a))).toBe(9 * Math.abs(a - b));
    says(all, 'desk.excel-04', { full: ['$18m too high', 'A line of $18m', 'A line of $9m', '18 divides by 9 | Someone typed 64 for 46'], short: ['twice one of the numbers', 'divides by nine'] });
  });
  it('05: all sixteen prices', () => {
    const multiples = [7, 8, 9, 10], ebitdas = [20, 22, 24, 26], full = partOf(find('desk.excel-05'), 'full');
    expect(full).toContain(['EBITDA', ...multiples.map((m) => `${x1(m)}x`)].join(' | '));
    for (const e of ebitdas) expect(full).toContain([`$${e}m`, ...multiples.map((m) => `$${e * m}m`)].join(' | '));
    says(all, 'desk.excel-05', { short: [`At 8 times and $22 million it should say $${8 * 22} million`], trap: [`the ${multiples.length * ebitdas.length} prices`], options: ['all 16 cases'] });
  });
});

describe('desk.format', () => {
  it('02: one growth rate left behind', () => {
    const grow = (rates: number[]): number => rates.reduce((a, g) => a * (1 + g), 200), at5 = grow(Array(5).fill(0.05)), at4 = grow(Array(5).fill(0.04)), missed = grow([0.04, 0.04, 0.05, 0.04, 0.04]);
    says(all, 'desk.format-02', { full: ['$200m', `5% in every year | $${x1(at5)}m`, `4% in every year | $${x1(at4)}m`, `4%, with one year still at 5% | $${x1(missed)}m`, `$${x1(missed - at4)}m too high`] });
  });
  it('04: a mistake made once stays the same size, and one made every year grows', () => {
    // Cash is built up from flows, and the other side of the balance sheet from the true flows. The check is the difference.
    const flows = [10, 12, 15, 11, 14], gap = (slip: (year: number) => number): number[] => { let cash = 50, truth = 50; return flows.map((f, y) => { truth += f; cash += f - slip(y); return truth - cash; }); };
    expect(gap((y) => (y === 0 ? 6 : 0))).toEqual([6, 6, 6, 6, 6]);
    expect(gap(() => 6)).toEqual([6, 12, 18, 24, 30]);
    expect(3 - -3).toBe(6); // a $3m line with the wrong sign
    says(all, 'desk.format-04', { full: ['Off by $6m in one year, and by $6m every year after', 'Off by more each year', 'a $6m line that is missing, or a $3m line with the wrong sign'], follow: ['$6 million', '$3 million with the wrong sign'] });
    expect(0.1 + 0.2 === 0.3).toBe(false); expect(Math.abs(0.1 + 0.2 - 0.3) < 0.01).toBe(true); // why the check allows a leftover
  });
  it('05: a page whose three numbers do not agree', () => {
    says(all, 'desk.format-05', { short: ['8 times EBITDA of $12.4 million', `about $${Math.round(8 * 12.4)} million`, '$96 million'], full: [`$96m / $12.4m = ${x1(96 / 12.4)}x`] });
  });
});

describe('desk.email', () => {
  it('01: it really is six sentences', () => {
    const q = find('desk.email-01'), letter = /“(.*?)”/s.exec(q.short)![1].replace(/^Ms\. /, '');
    expect(letter.split(/(?<=[.?])\s+/)).toHaveLength(6);
    expect(q.short).toContain('Six sentences');
    says(all, 'desk.email-01', { full: ['forty people', 'Two days'] });
  });
  it('03: fifteen minutes', () => expect(1 + 10 + 2 + 2).toBe(15));
  it('05: eleven companies', () => { expect(9 + 2).toBe(11); says(all, 'desk.email-05', { follow: ['eleven companies', 'sure about nine', 'the two that I’m not'] }); });
  it('06: what $0.9m of EBITDA does to the price', () => {
    const was = 12.4, is = 11.5, cut = was - is;
    says(all, 'desk.email-06', { short: [`cut EBITDA by $${x1(cut)}m`, `$${was} million, and now it’s $${is} million`, `about $${Math.round(cut * 8)} million off the price`], full: [`$${was}m is now $${is}m`, `cut EBITDA by $${x1(cut)}m`], follow: [`$${x1(cut)} million`] });
  });
});
