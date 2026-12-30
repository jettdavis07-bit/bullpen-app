import { expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { a1, Book, dependents, hintAt, jump, labelOf, pointing, precedents, preview, ref, regionOf, stepsOf, suggestions, sumFor, summaryOf, troubleIn, turnDollars, type Editor, type Range, type Ref } from '~/sheet/engine';

/** Nothing a person can type, paste or press may throw. Errors are values, trouble is a sentence, and a refused edit leaves everything as it was. */
const SCRAPS = ['=', '=', '=', '(', ')', '(', ')', ',', ',', ';', '{', '}', '"', "'", '!', '$', '%', '^', '&', '+', '-', '*', '/', '<', '>', '=', ':', '.', '#', '@', '[', ']', ' ', '\n', '\t', '×', '—', '“', '1', '2', '0.5', '1e9', '1E+400', '12%', '1/31/2027', 'A1', 'B2', '$A$1', 'A1:B3', 'C:C', '2:3', 'Other!A1', "'Other'!B2", 'Nowhere!A1', 'rate', 'loop', 'x', 'TRUE', '#REF!', '#N/A', '€', '😀', '\ud800',
  'SUM(', 'IF(', 'INDEX(', 'VLOOKUP(', 'OFFSET(', 'INDIRECT(', 'TEXT(', 'NPV(', 'IRR(', 'DATE(', 'XLOOKUP(', 'SUMIFS(', 'REPT(', 'SUBSTITUTE(', 'CHOOSE(', 'EDATE(', 'PRICE(', 'XIRR(', 'SUBTOTAL(', 'AGGREGATE(', 'LEFT(', 'MATCH('];

const start = (): Book => new Book({
  v: 1, names: { rate: 'Model!$B$2', loop: '=loop+1' },
  sheets: [
    { name: 'Model', cells: { A1: ['Revenue'], B1: [100], B2: [0.1], C1: ['=B1*2'], C2: ['=C1*rate'], D1: ['=SUM(B:B)'], F1: ['=C2'], F2: [0.2], G1: [1] }, tables: [{ at: 'F1:G3', colInput: 'B2' }], groups: { rows: [[4, 6, true]] }, freeze: 'B2' },
    { name: 'Other', cells: { A1: [5], B2: ['=Model!C2'] } },
  ],
});

it('nothing typed throws, in the bar or in a cell', () => {
  const rng = new Rng('typing'), book = start(), cell = (): Ref => ({ sheet: rng.pick(['Model', 'Other']), row: rng.int(0, 5), col: rng.int(0, 6) });
  for (let i = 0; i < 6000; i++) {
    const text = (rng.chance(0.7) ? '=' : '') + Array.from({ length: rng.int(1, 9) }, () => rng.pick(SCRAPS)).join(''), at = cell(), caret = rng.int(0, text.length);
    try {
      troubleIn(text);
      preview(book, at, text);
      hintAt(text, caret);
      suggestions(book, text, caret);
      pointing(book, text, at.sheet);
      turnDollars(text, caret, Math.min(text.length, caret + rng.int(0, 4)));
      const shown = preview(book, at, text);
      let trouble: unknown = null;
      const change = book.edit('Type', (e) => { trouble = e.type(at, text); });
      const v = book.value(at);
      if (typeof v === 'object' && v !== null) expect(v.err).toMatch(/^#/);
      // What the bar promises is what the cell shows.
      if (!trouble && !change.refused && !/OFFSET|INDIRECT/.test(text)) expect(book.text(at)).toBe(shown.text);
      book.typed(at); labelOf(book, at); stepsOf(book, at); precedents(book, at, true); dependents(book, at, true);
      if (i % 40 === 0) { const data = book.toData(); expect(new Book(data).toData()).toEqual(data); }
    } catch (e) { throw new Error(`${JSON.stringify(text)} in ${a1(at, { sheet: true })}: ${e instanceof Error ? e.stack : String(e)}`); }
  }
});

/** What every cell of a sheet holds, shows and looks like. */
const picture = (book: Book, sheet: string): Map<string, string> => new Map(book.cells(sheet, true).map((c) => [a1(c.at), JSON.stringify([c.typed, c.value, c.look])]));

it('no edit throws, whatever its size and place. The answers are those of a book opened fresh, every cell that changed is named, and undo always leads back', () => {
  const rng = new Rng('edits'), first = start().toData();
  for (let run = 0; run < 8; run++) {
    const book = new Book(first);
    let was = new Map(book.sheets().map((s) => [s, picture(book, s)])), doing = '';
    book.on((change) => {
      const is = new Map(book.sheets().map((s) => [s, picture(book, s)])), named = new Set(change.cells.map((c) => a1(c, { sheet: true })));
      for (const [sheet, now] of is) {
        const then = was.get(sheet);
        // A sheet that has just come, or come back, is drawn as a whole.
        if (then) for (const k of new Set([...then.keys(), ...now.keys()])) if (then.get(k) !== now.get(k) && !named.has(a1(ref(k, sheet), { sheet: true }))) throw new Error(`${doing} does not say that ${sheet}!${k} went from ${then.get(k)} to ${now.get(k)}`);
      }
      was = is;
    });
    /** Numbers in a loop depend on where they started, so books with loops only have to agree that there is one. */
    const sameAsFresh = (): void => {
      const data = book.toData(), again = new Book(data);
      expect(again.toData()).toEqual(data);
      if (book.iterate) return;
      expect(again.loops().length > 0, doing).toBe(book.loops().length > 0);
      if (!book.loops().length) for (const s of book.sheets()) expect(picture(book, s), `${doing}, ${s}`).toEqual(picture(again, s));
    };
    const cell = (): Ref => ({ sheet: 'Model', row: rng.chance(0.004) ? 1_048_575 : rng.int(0, 8), col: rng.chance(0.02) ? 16_383 : rng.int(0, 8) });
    const block = (): Range => { const p = cell(), q = cell(), whole = rng.next(); return whole < 0.08 ? { sheet: 'Model', top: 0, bottom: 1_048_575, left: 1, right: 2 } : whole < 0.16 ? { sheet: 'Model', top: 1, bottom: 2, left: 0, right: 16_383 } : p.row > 99 || q.row > 99 || p.col > 99 || q.col > 99 ? { sheet: 'Model', top: p.row, bottom: p.row, left: p.col, right: p.col } : { sheet: 'Model', top: Math.min(p.row, q.row), bottom: Math.max(p.row, q.row), left: Math.min(p.col, q.col), right: Math.max(p.col, q.col) }; };
    const works: [string, (e: Editor) => void][] = [
      ['fill', (e) => e.fill(block(), block(), rng.pick(['auto', 'copy', 'series'] as const))],
      ['paste', (e) => { e.paste(book.clip(block()), rng.chance(0.5) ? cell() : block(), rng.pick(['all', 'formulas', 'values', 'formats', 'transpose'] as const)); }],
      ['move', (e) => e.move(block(), rng.chance(0.2) ? { ...cell(), sheet: 'Other' } : cell())],
      ['clear', (e) => e.clear(block(), rng.pick(['contents', 'looks', 'all'] as const))],
      ['style', (e) => e.style(block(), { bold: true, num: rng.pick(['0.0%', undefined, 'garbage"', '#,##0']) })],
      ['insert rows', (e) => e.insertRows('Model', rng.int(0, 9), rng.int(0, 3))], ['delete rows', (e) => e.deleteRows('Model', rng.int(0, 9), rng.int(0, 3))],
      ['insert columns', (e) => e.insertCols('Model', rng.int(0, 9), rng.int(0, 3))], ['delete columns', (e) => e.deleteCols('Model', rng.int(0, 9), rng.int(0, 3))],
      ['sheets', (e) => { const s = e.addSheet(); e.renameSheet(s, `Case ${rng.int(1, 99)}`); }], ['copy a sheet', (e) => { e.copySheet('Model'); }],
      ['note', (e) => e.note(cell(), rng.pick(['why', null]))], ['name', (e) => e.name(rng.pick(['rate', 'cost', 'B4', '']), rng.pick(['Model!$C$1', '0.5', '=(', null]))],
      ['table', (e) => e.table(block(), rng.chance(0.5) ? cell() : null, rng.chance(0.5) ? cell() : null)], ['group', (e) => { e.group('Model', 'rows', 1, 3); e.fold('Model', 'rows', 1, 3, true); }],
      ['freeze', (e) => e.freeze('Model', cell())], ['width', (e) => e.width('Model', 0, 3, rng.pick([12, null]))], ['loops', (e) => e.iterate(rng.pick([{ max: 20, change: 0.001 }, null]))],
      ['type', (e) => { e.type(cell(), rng.pick(['=A1+1', '=SUM(A1:C4)', '12%', 'Feb', '=F2', '=OFFSET(B1,1,1)'])); }],
    ];
    let steps = 0;
    for (let i = 0; i < 30; i++) {
      const [name, work] = rng.pick(works), before = JSON.stringify(book.toData());
      doing = `run ${run}, edit ${i}, ${name}`;
      try {
        const change = book.edit(name, work);
        if (change.refused) expect([name, change.refused, JSON.stringify(book.toData())]).toEqual([name, change.refused, before]);
        sameAsFresh();
        book.view({ sheet: 'Model', top: 0, left: 0, bottom: 30, right: 12 });
        const at = cell();
        jump(book, at, rng.pick(['up', 'down', 'left', 'right'] as const)); regionOf(book, at); sumFor(book, at); summaryOf(book, block());
      } catch (e) { throw new Error(`${name}: ${e instanceof Error ? e.stack : String(e)}`); }
    }
    for (doing = `run ${run}, going back`; book.undo(); steps++) if (steps % 4 === 0) sameAsFresh();
    expect(steps).toBeGreaterThan(5);
    expect(book.toData()).toEqual(first);
  }
});
