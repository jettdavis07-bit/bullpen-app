/** Regression tests for sheet-13 (empty divisor label) and sheet-2 (free-layout missing $). */
import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { models as dcfModels } from '~/content/models/dcf/whole';
import { models as lboModels } from '~/content/models/lbo/paper';
import { handIn } from '~/models/work';
import { a1, Book, mark, range, ref } from '~/sheet/engine';

describe('D1 sheet engine repairs', () => {
  it('sheet-13: empty divisor cell C99 in lbo.paper uses its address instead of row 7 label', () => {
    const lbo = lboModels.find((m) => m.id === 'lbo.paper')!.make(new Rng('d1-sheet-13'));
    const key = new Book(lbo.key);
    const book = new Book(lbo.start);
    book.edit('DivEmpty', (e) => e.set(ref('Model!D17'), '=C5/C99'), { force: true });
    const [m] = mark(book, key, [{ at: ref('Model!D17') }], { hide: true });
    expect(m.say).toContain('`C99`');
    expect(m.say).toContain('empty');
    expect(m.say).not.toContain('Growth, every year');
  });

  it('sheet-2: free-layout missing $ on discount factor names empty cell and $ instead of blaming WACC (C6)', () => {
    const run = dcfModels.find((m) => m.id === 'dcf.empty-page')!.make(new Rng('d1-sheet-2'));
    const key = new Book(run.key);
    const start = new Book(run.start);
    const book = new Book(run.key);
    const used = book.used('Model')!;
    book.edit('move', (e) => e.move(range(`Model!A17:${a1({ sheet: 'Model', row: Math.max(used.bottom, 50), col: 8 })}`, 'Model'), ref('Model!A21')));
    const findRow = (label: string): number => book.cells('Model').find((c) => c.at.col === 0 && c.value === label)!.at.row;
    const factorRow = findRow('Discount factor'), periodRow = findRow('Years from today');
    const cols = ['D', 'E', 'F', 'G', 'H'], baseCols = ['C', 'D', 'E', 'F', 'G'];
    book.edit('miss$', (e) => {
      for (let i = 0; i < cols.length; i++) {
        e.set({ sheet: 'Model', row: factorRow, col: 3 + i }, `=1/(1+${baseCols[i]}6)^${cols[i]}${periodRow + 1}`);
      }
    });
    const res = handIn(book, key, run.checks, { free: true, start });
    const evMark = res.marks.find((m) => m.at.row === 8 && m.at.col === 2)!; // C9
    expect(evMark.verdict).toBe('wrong');
    expect(evMark.say).not.toContain('and the finished model does not');
    expect(evMark.say).toMatch(/empty/);
    expect(evMark.say).toMatch(/\$|F4/);
  });
});
