// @vitest-environment happy-dom
/** Regression tests for sheet-5: Try other numbers on finished models and locked-cell messages. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { done, kit, setCatalog, store, toys } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import { Rng } from '~/core/rng';
import { build as buildPaper, draw as drawPaper, models as lboPaperModels } from '~/content/models/lbo/paper';
import { rows } from '~/generated/catalog';
import { ModelPage } from '~/models/ModelPage';
import { close, keepBook, kept, openWork, slugOf } from '~/models/state';
import { go } from '~/core/router';
import { Book, range, type BookData } from '~/sheet/engine';
import { SheetState } from '~/sheet/ui/state';
import { play } from '../sheet/ui/hands';
import { blueInputs, sandboxBook, showCell } from '~/models/work';

const paperTask = lboPaperModels.find((m) => m.id === 'lbo.paper')!;
const books = kit.drawer<BookData>('books');

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: Date.parse('2027-01-12T18:00:00Z'), toFake: ['Date'] });
  for (const { id } of kept.all()) kept.remove(id);
  for (const { id } of done.all()) done.remove(id);
  for (const { id } of toys.all()) toys.remove(id);
  await store.startOver();
  setCatalog(readCatalog(rows));
  Element.prototype.scrollIntoView = () => {};
  window.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('sheet-5: locked-cell messages', () => {
  it('does not say "fixed for the test" when deleting a locked cell on a non-test sheet', () => {
    const b = new Book({
      v: 1,
      sheets: [{
        name: 'Model',
        cells: { E8: [10], F8: [20] },
        locked: ['E8:F8'],
      }],
    });
    const s = new SheetState(b);
    s.select({ sheet: 'Model', row: 7, col: 4 });
    play(s, 'Delete');
    expect(s.say).toBeTruthy();
    expect(s.say).not.toMatch(/for the test/i);
  });

  it('keeps the locked-cell message on screen after Enter and clears it on the next key', () => {
    const b = new Book({
      v: 1,
      sheets: [{
        name: 'Model',
        cells: { C7: [0.07], C8: [0.08] },
        locked: ['C7:C8'],
      }],
    });
    const s = new SheetState(b);
    s.select({ sheet: 'Model', row: 6, col: 2 });
    play(s, '7 0 Enter');
    expect(s.say).toBe('C7 is fixed and cannot be changed.');
    play(s, 'Down');
    expect(s.say).toBeNull();
  });
});

describe('sheet-5: Try other numbers on a finished paper LBO', () => {
  it('opens an unsaved copy with only blue inputs unlocked, moves IRR on growth change, and restores everything unchanged on Back to my sheet', async () => {
    const w = await openWork(paperTask);
    const p = drawPaper(new Rng(`${paperTask.id}|${w.kept.seed}`));
    const built = buildPaper(p);
    const growthAt = built.at('growth');
    const irrAt = built.at('irr');
    const rev2027At = built.at('revenue', 2027);
    const originalGrowth = w.key.value(growthAt) as number;
    const originalIrr = w.key.value(irrAt) as number;

    // Complete all cells and close the lab with a fixed score and time.
    for (const c of w.run.checks) showCell(w.book, w.key, c.at);
    const savedBefore = structuredClone(w.book.toData());
    await keepBook(paperTask.id, w.book);
    const finished = close(paperTask, { ...w.kept, begun: true }, 0.85, 600_000);

    go('model', slugOf(paperTask.id));
    const { getByRole } = render(<ModelPage />);

    const tryBtn = await waitFor(() => getByRole('button', { name: 'Try other numbers' }));
    fireEvent.click(tryBtn);

    const backBtn = await waitFor(() => getByRole('button', { name: 'Back to my sheet' }));
    expect(backBtn).toBeTruthy();

    // Locate the sheet grid and verify growth rate is editable while formulas stay locked.
    const sheetEl = document.querySelector('.sh')!;
    const nameBox = sheetEl.querySelector<HTMLInputElement>('.sh-name')!;
    const formulaBox = sheetEl.querySelector<HTMLTextAreaElement>('.sh-fx textarea')!;

    // Go to a formula cell (2027E revenue) and confirm it is locked.
    const revCoord = `${String.fromCharCode(65 + rev2027At.col)}${rev2027At.row + 1}`;
    fireEvent.focus(nameBox);
    fireEvent.input(nameBox, { target: { value: revCoord } });
    fireEvent.keyDown(nameBox, { key: 'Enter' });
    fireEvent.input(formulaBox, { target: { value: '999' } });
    await waitFor(() => expect(sheetEl.querySelector('[role="alert"]')?.textContent).toContain('fixed'));

    // Go to growth rate (blue input), change it to originalGrowth + 0.10, and verify IRR moves.
    const growthCoord = `${String.fromCharCode(65 + growthAt.col)}${growthAt.row + 1}`;
    const irrCoord = `${String.fromCharCode(65 + irrAt.col)}${irrAt.row + 1}`;
    fireEvent.focus(nameBox);
    fireEvent.input(nameBox, { target: { value: growthCoord } });
    fireEvent.keyDown(nameBox, { key: 'Enter' });
    const newGrowth = `${Math.round((originalGrowth + 0.1) * 100)}%`;
    fireEvent.input(formulaBox, { target: { value: newGrowth } });
    fireEvent.keyDown(formulaBox, { key: 'Enter' });

    // Check IRR cell text in the sandbox sheet.
    fireEvent.focus(nameBox);
    fireEvent.input(nameBox, { target: { value: irrCoord } });
    fireEvent.keyDown(nameBox, { key: 'Enter' });
    const expectedMinIrr = (originalIrr * 100).toFixed(1);
    await waitFor(() => {
      const explainResult = document.querySelector('.model-explain .model-numbers strong')?.textContent ?? '';
      const movedVal = parseFloat(explainResult.replace('%', ''));
      expect(movedVal).toBeGreaterThan(parseFloat(expectedMinIrr));
    });

    // Confirm nothing was saved to the store and score/time did not change while editing the copy.
    expect(kept.one(paperTask.id)?.score).toBe(finished.score);
    expect(kept.one(paperTask.id)?.ms).toBe(finished.ms);
    expect(await books.get(slugOf(paperTask.id))).toEqual(savedBefore);

    // Go back to the user's finished sheet.
    fireEvent.click(backBtn);
    await waitFor(() => expect(getByRole('button', { name: 'Try other numbers' })).toBeTruthy());

    // Sheet, score, time, and saved copy are all exactly unchanged.
    expect(kept.one(paperTask.id)?.score).toBe(finished.score);
    expect(kept.one(paperTask.id)?.ms).toBe(finished.ms);
    expect(await books.get(slugOf(paperTask.id))).toEqual(savedBefore);
    expect(w.book.value(growthAt)).toBe(originalGrowth);
    expect(w.book.value(irrAt)).toBe(originalIrr);
  });

  it('locks formulas, labels, empty cells, and sensitivity table headers while unlocking blue inputs', () => {
    const p = drawPaper(new Rng('paper-locks'));
    const built = buildPaper(p);
    const key = new Book(built.data);
    const copy = sandboxBook(key);
    const open = blueInputs(key);
    expect(open.length).toBeGreaterThan(0);
    expect(copy.isLocked(built.at('growth'))).toBe(false);
    expect(copy.isLocked(built.at('margin'))).toBe(false);
    expect(copy.isLocked(built.at('revenue', 2026))).toBe(false);
    expect(copy.isLocked(built.at('revenue', 2027))).toBe(true);
    expect(copy.isLocked(built.at('irr'))).toBe(true);
    expect(copy.isLocked({ sheet: 'Model', row: 0, col: 0 })).toBe(true);
    expect(copy.isLocked({ sheet: 'Model', row: 50, col: 8 })).toBe(true);
    const tbl = copy.layout('Model').tables![0];
    const tbox = range(tbl.at, 'Model');
    expect(copy.isLocked({ sheet: 'Model', row: tbox.top, col: tbox.left + 1 })).toBe(true);
    expect(copy.isLocked({ sheet: 'Model', row: tbox.top + 1, col: tbox.left })).toBe(true);
    expect(copy.isLocked({ sheet: 'Model', row: tbox.top + 1, col: tbox.left + 1 })).toBe(true);
  });
});
