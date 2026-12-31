/** Regression tests for H3 (spreadsheets and the keyboard). */
import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { models as dcfModels } from '~/content/models/dcf/whole';
import { heard } from '~/keys/quick';
import { reading } from '~/models/words';
import { drawn, handIn } from '~/models/work';
import { Book, flex, mark, readFormula, ref, type BookData } from '~/sheet/engine';
import { Shape } from '~/sheet/ui/shape';
import { SheetState } from '~/sheet/ui/state';
import { play, stateOf, typed, where } from './ui/hands';
import { DCF, dcfModel } from './engine/models/dcf';
import { statementsModel } from './engine/models/statements';

const bookOf = (data: BookData) => new Book(data);

describe('H3 spreadsheet engine and UI fixes', () => {
  it('sheet-1: Tab moves right from free cells instead of jumping to wanted answer cells', () => {
    const data: BookData = {
      v: 1,
      sheets: [{
        name: 'Model',
        cells: { A1: ['Label'], C6: [null], C7: [null], C20: [1] },
        locked: ['A1:D14'],
      }],
    };
    const b = bookOf(data);
    const s = new SheetState(b, { wanted: [ref('Model!C6'), ref('Model!C7')] });
    s.select(ref('Model!C20'));
    s.advance('right');
    expect(where(s)).toBe('D20');
    s.select(ref('Model!C6'));
    s.advance('right');
    expect(where(s)).toBe('C7');
    s.advance('left');
    expect(where(s)).toBe('C6');
  });

  it('sheet-2: free-layout grading hides private key formulas and finds own typed constants', () => {
    const task = dcfModels.find((m) => m.id === 'dcf.empty-page')!;
    const run = task.make(new Rng('h3-sheet-2'));
    const key = new Book(run.key);
    const start = new Book(run.start);
    const book = new Book(run.start);
    // Deliberately put a wrong number in the first answer cell linked to an own cell far from key's layout.
    const first = run.checks[0].at;
    book.edit('Own', (e) => {
      e.set(ref('Model!D25'), 42);
      e.set(first, '=D25');
    });
    const res = handIn(book, key, run.checks, { free: true, start });
    const m = res.marks[0];
    expect(m.verdict).toBe('wrong');
    expect(m.say).not.toContain('The finished model has `=');
    // Also check flex on a right answer cell that rests on a typed constant in user space.
    const rightVal = key.value(first) as number;
    book.edit('Const', (e) => {
      e.set(ref('Model!D25'), rightVal);
      e.set(first, '=D25');
    });
    const fl = flex(book, key, undefined, {
      free: true,
      shared: [
        ...run.checks.map((c) => c.at),
        ...start.sheets().flatMap((sh) => start.cells(sh).filter((c) => start.isLocked(c.at)).map((c) => c.at)),
      ],
      checks: run.checks.map((c) => c.at),
    })[0];
    expect(fl.works).toBe(false);
    expect(fl.flaws.some((f) => f.kind === 'typed' && f.at.row === 24 && f.at.col === 3)).toBe(true);
  });

  it('sheet-4: right number with a constant typed inside is flagged as typed', () => {
    const w = statementsModel();
    const key = new Book(w.data);
    const b = new Book(w.data);
    const at = w.at('rd', 2029);
    const rev = w.at('revenue', 2029);
    const rate = key.value(w.at('rd_pct', 2029)) as number;
    b.edit('TypedConst', (e) => e.set(at, `=F6*${rate}`));
    expect(rev.row).toBe(5);
    const [m] = mark(b, key, [{ at }], { hide: true });
    expect(m.verdict).toBe('typed');
    expect(m.say).toMatch(/typed inside\. Point at/i);
  });

  it('sheet-6: shifted reference after fill right mentions $ and F4', () => {
    const data: BookData = {
      v: 1,
      sheets: [{
        name: 'Model',
        cells: {
          A1: ['Growth'], C1: [0.1],
          A2: ['Rev'], C2: [100], D2: ['=C2*(1+$C$1)'], E2: ['=D2*(1+$C$1)'],
        },
      }],
    };
    const key = bookOf(data);
    const book = bookOf(data);
    // User omitted $ on C1 and filled right to E2, so E2 reads empty D1.
    book.edit('Bad', (e) => e.set(ref('Model!E2'), '=D2*(1+D1)'));
    const [m] = mark(book, key, [{ at: ref('Model!E2') }], { hide: true });
    expect(m.verdict).toBe('wrong');
    expect(m.say).toMatch(/\$|F4/);
    expect(m.say).toMatch(/empty/);
  });

  it('sheet-7: trailing operator puts caret at the end so typing continues the formula', () => {
    const s = stateOf({ A1: 10, B1: 20, C1: '' }, { start: 'C1' });
    play(s, '=A1/B1* Enter');
    expect(s.typing?.trouble?.say).toMatch(/^The formula stops after the /);
    expect(s.typing?.from).toBe(s.typing?.text.length);
    expect(s.typing?.to).toBe(s.typing?.text.length);
    expect(s.points).toBe(false);
    play(s, '365 Enter');
    expect(typed(s, 'C1')).toBe('=A1/B1*365');
  });

  it('sheet-10: insert/delete rows below locked range is allowed, inside is refused', () => {
    const b = bookOf({
      v: 1,
      sheets: [{ name: 'Model', cells: { A1: ['Header'], A5: ['Row'] }, locked: ['A1:D3'] }],
    });
    expect(b.edit('In', (e) => e.insertRows('Model', 1, 1)).refused).toBeTruthy();
    expect(b.edit('Below', (e) => e.insertRows('Model', 4, 1)).refused).toBeUndefined();
    expect(b.value(ref('Model!A6'))).toBe('Row');
  });

  it('sheet-12: formula view does not double frozen columns', () => {
    const b = bookOf({
      v: 1,
      sheets: [{ name: 'Model', cells: { A1: ['Very long row label'], C1: [100] }, freeze: 'B2', widths: { A: 30, C: 10 } }],
    });
    const sizes = { row: 24, digit: 8, pad: 4, most: 640 };
    const normal = new Shape(b, 'Model', sizes, false);
    const wide = new Shape(b, 'Model', sizes, true);
    expect(wide.colW(0)).toBe(normal.colW(0));
    expect(wide.colW(2)).toBeGreaterThan(normal.colW(2));
  });

  it('sheet-13: grade errors explain why and reading() labels empty cells plainly', () => {
    const w = dcfModel({ ...DCF });
    const key = new Book(w.data);
    const book = new Book(w.data);
    book.edit('Div', (e) => e.set(w.at('price'), '=C40/C99'));
    const [m] = mark(book, key, [{ at: w.at('price') }], { hide: true });
    expect(m.say).toMatch(/empty/);
    const r = reading(book, w.at('price'));
    expect(r?.parts.some((p) => p.words.includes('C99, which is empty'))).toBe(true);
  });

  it('sheet-16: carried marks have their own look, not half', () => {
    const d = drawn({ at: ref('Model!C1'), verdict: 'carried', say: 'ok', earned: 1, worth: 1, got: 1, want: 2 });
    expect(d.look).toBe('carried');
    const t = drawn({ at: ref('Model!C1'), verdict: 'typed', say: 'half', earned: 0.5, worth: 1, got: 2, want: 2 });
    expect(t.look).toBe('half');
  });

  it('sheet-18: End mode toggles status and makes the next arrow jump to the edge', () => {
    const s = stateOf({ A1: 1, B1: 2, C1: 3, D1: 4 }, { start: 'A1' });
    play(s, 'End');
    expect(s.mode).toBe('End mode');
    play(s, 'Right');
    expect(where(s)).toBe('D1');
    expect(s.mode).toBe('Ready');
  });

  it('sheet-19: Ctrl+Shift+8 is accepted for select-all in quick keys', () => {
    expect(heard('select-all', ['Ctrl+Shift+8'], false)).toBe('right');
  });

  it('sheet-20: =2x3 offers =2*3 instead of =2*x3', () => {
    const r = readFormula('=2x3');
    expect('say' in r && r.fix).toBe('=2*3');
  });
});
