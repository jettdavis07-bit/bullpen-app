import { describe, expect, it } from 'vitest';
import { a1, Book, colName, isErr, range, ref, type BookData, type SheetData, type Value } from '~/sheet/engine';

const M = 'Model';
type Cells = Record<string, string | number | boolean | null>;
const bookOf = (cells: Cells, more: Partial<BookData> = {}, sheet: Partial<SheetData> = {}): Book =>
  new Book({ v: 1, sheets: [{ name: M, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v]])), ...sheet }], ...more });
const at = (s: string) => ref(s, M);
const plain = (v: Value) => (isErr(v) ? v.err : v);
const value = (b: Book, s: string) => plain(b.value(ref(s, M)));
const set = (b: Book, cells: Cells) => b.edit('Set', (e) => { for (const [k, v] of Object.entries(cells)) e.set(at(k), v); });

describe('working out what depends on a change', () => {
  it('works out only that, and names it', () => {
    const b = bookOf({ A1: 1, B1: '=A1*2', C1: '=B1+1', D1: 5, E1: '=D1*2', F1: '=IF(A1>0,"up","down")' });
    expect(set(b, { A1: 3 }).cells.map((c) => a1(c)).sort()).toEqual(['A1', 'B1', 'C1']);
    expect([value(b, 'C1'), value(b, 'E1')]).toEqual([7, 10]);
  });
  it('follows OFFSET and INDIRECT, whose cells cannot be told from the formula', () => {
    const b = bookOf({ A1: 1, A2: 2, A3: 3, B1: 2, C1: '=OFFSET(A1,B1,0)', C2: '=INDIRECT("A"&B1)', C3: '=SUM(OFFSET(A1,0,0,B1,1))' });
    expect(['C1', 'C2', 'C3'].map((c) => value(b, c))).toEqual([3, 2, 3]);
    set(b, { A3: 30 });
    expect(value(b, 'C1')).toBe(30);
    set(b, { B1: 1 });
    expect(['C1', 'C2', 'C3'].map((c) => value(b, c))).toEqual([2, 1, 1]);
    // What reads such a cell has to follow too. D1 only mentions A1, and gets its number from A9.
    const c = bookOf({ A1: 1, D1: '=OFFSET(A1,8,0)', E1: '=D1*2', F1: '=E1+1' });
    expect(set(c, { A9: 5 }).cells.map((r) => a1(r)).sort()).toEqual(['A9', 'D1', 'E1', 'F1']);
    expect(['D1', 'E1', 'F1'].map((r) => value(c, r))).toEqual([5, 10, 11]);
  });
  it('turns a hair at the end of a subtraction into exactly 0, unless there are brackets around it', () => {
    // Without this, a balance sheet that balances shows -0.0 in its check row. In binary neither of these comes out even.
    const b = bookOf({ A1: '=1.333+1.225-1.333-1.225', A2: '=(1.333+1.225-1.333-1.225)', A3: '=0.5-0.4-0.1', A4: '=1*(0.5-0.4-0.1)', A5: '=IF(A1=0,"balances","does not")', A6: '=1-0.999999' });
    expect(['A1', 'A3', 'A5'].map((c) => value(b, c))).toEqual([0, 0, 'balances']);
    expect([value(b, 'A2'), value(b, 'A4')]).toEqual([1.333 + 1.225 - 1.333 - 1.225, 0.5 - 0.4 - 0.1]);
    expect(value(b, 'A2')).not.toBe(0);
    expect(value(b, 'A6')).toBeCloseTo(0.000001, 12);
  });
  it('reads whole columns, and notices a cell that is typed further down', () => {
    const b = bookOf({ A1: 1, A2: 2, B1: '=SUM(A:A)', C2: '=SUM(1:1)' });
    set(b, { A900: 10, Z1: 5 });
    expect([value(b, 'B1'), value(b, 'C2')]).toEqual([13, 19]);
  });
  it('sees a reference to an empty cell come alive', () => {
    const b = bookOf({ B1: '=A1+1' });
    set(b, { A1: 4 });
    expect(value(b, 'B1')).toBe(5);
    b.edit('Clear', (e) => e.clear(range('A1', M)));
    expect(value(b, 'B1')).toBe(1);
  });
});

describe('circular references', () => {
  it('are found and named cell by cell when they are not allowed', () => {
    const b = bookOf({ A1: '=C1+1', B1: '=A1*2', C1: '=B1-1', D1: '=A1', E1: 5, F1: '=E1' });
    expect(['A1', 'B1', 'C1', 'D1', 'F1'].map((c) => value(b, c))).toEqual(['#CIRC!', '#CIRC!', '#CIRC!', '#CIRC!', 5]);
    const [loop] = b.loops(), names = loop.cells.map((c) => a1(c));
    // Each one reads the next, and the last one reads the first.
    expect([...names].sort()).toEqual(['A1', 'B1', 'C1']);
    expect(names.map((n, i) => b.typed(at(n)).includes(names[(i + 1) % 3]))).toEqual([true, true, true]);
    set(b, { C1: 10 });
    expect([value(b, 'A1'), value(b, 'B1'), b.loops()]).toEqual([11, 22, []]);
  });
  it('do not count when a switch turns them off', () => {
    const b = bookOf({ A1: 0, B1: '=IF(A1=0,0,C1*0.1)', C1: '=100+B1' });
    expect([value(b, 'C1'), b.loops()]).toEqual([100, []]);
    set(b, { A1: 1 });
    expect([value(b, 'C1'), b.loops().length]).toEqual(['#CIRC!', 1]);
    set(b, { A1: 0 });
    expect([value(b, 'C1'), b.loops()]).toEqual([100, []]);
  });
  it('settle when they are allowed, AVERAGE and all', () => {
    // A1 = 10% of the average of 100 - A1 and 50 - A1, so 1.1 A1 = 7.5.
    const b = bookOf({ A1: '=AVERAGE(A2,A3)*0.1', A2: '=100-A1', A3: '=50-A1' }, { iterate: { max: 100, change: 1e-9 } });
    expect(value(b, 'A1')).toBeCloseTo(7.5 / 1.1, 8);
    expect(b.loops().every((l) => l.settled)).toBe(true);
    set(b, { A2: '=200-A1' });
    expect(value(b, 'A1')).toBeCloseTo(12.5 / 1.1, 8);
  });
  it('go round as often as the book allows and no more, as in Excel', () => {
    const b = bookOf({ A1: '=A1+1' }, { iterate: { max: 100, change: 0.001 } });
    expect([value(b, 'A1'), b.loops()[0].settled]).toEqual([100, false]);
  });
  it('stay stuck on an error as they do in Excel, until the book is worked out afresh', () => {
    const b = bookOf({ A1: 2, B1: '=10/A1+C1*0.1', C1: '=B1*0.5' }, { iterate: { max: 100, change: 1e-9 } });
    expect(value(b, 'B1')).toBeCloseTo(5 / 0.95, 7);
    set(b, { A1: 0 });
    set(b, { A1: 2 });
    expect(value(b, 'B1')).toBe('#DIV/0!');
    b.restart();
    expect(value(b, 'B1')).toBeCloseTo(5 / 0.95, 7);
  });

  /**
   * 40 years of a loan that all spare cash goes to, with interest on the average of its opening and closing balance, five rows a year. Interest needs the closing
   * balance and the closing balance needs interest. By algebra: close = (open * (1 + k) - cash) / (1 - k) with k = rate * (1 - tax) / 2.
   */
  const rate = 0.08, tax = 0.25, years = 40;
  const loan = (iterate: BookData['iterate']): Book => {
    const cells: Cells = { A1: rate, A2: tax, A3: 1000 };
    for (let y = 0; y < years; y++) {
      const r = 5 + y * 5;
      cells[`B${r}`] = y ? `=B${r - 2}` : '=A3';              // open
      cells[`B${r + 1}`] = 60 + y;                            // cash before interest
      cells[`B${r + 2}`] = `=AVERAGE(B${r},B${r + 3})*$A$1`;  // interest
      cells[`B${r + 3}`] = `=B${r}-B${r + 4}`;                // close
      cells[`B${r + 4}`] = `=B${r + 1}-B${r + 2}*(1-$A$2)`;   // paid back
    }
    return bookOf(cells, { iterate });
  };
  const byAlgebra = (): number[] => { const k = (rate * (1 - tax)) / 2, out: number[] = []; for (let y = 0, open = 1000; y < years; y++) out.push((open = (open * (1 + k) - (60 + y)) / (1 - k))); return out; };
  it('200 rows of interest on average debt settle on the answer from algebra', () => {
    const b = loan({ max: 1000, change: 1e-10 }), want = byAlgebra();
    want.forEach((x, y) => expect(value(b, `B${5 + y * 5 + 3}`)).toBeCloseTo(x, 6));
    expect(b.loops().length).toBeGreaterThan(0);
    expect(b.loops().every((l) => l.settled)).toBe(true);
    // And again from where it stands, after a change.
    set(b, { A3: 900 });
    set(b, { A3: 1000 });
    want.forEach((x, y) => expect(value(b, `B${5 + y * 5 + 3}`)).toBeCloseTo(x, 6));
  });
  it('comes close enough with the settings Excel starts with', () => {
    const b = loan({ max: 100, change: 0.001 });
    byAlgebra().forEach((x, y) => expect(Math.abs((value(b, `B${5 + y * 5 + 3}`) as number) - x)).toBeLessThan(0.05));
  });
});

describe('sensitivity tables', () => {
  /** Equity value of 100 of cash flow growing at A2, discounted at A1, less 300 of debt. */
  const model: Cells = { A1: 0.1, A2: 0.03, A3: 100, A4: '=A3*(1+A2)/(A1-A2)', A5: '=A4-300' };
  const worth = (r: number, g: number, cash = 100) => (cash * (1 + g)) / (r - g) - 300;
  it('swap two inputs, and leave the book alone', () => {
    const b = bookOf({ ...model, D1: '=A5', E1: 0.02, F1: 0.03, G1: 0.04, D2: 0.09, D3: 0.1, D4: 0.11 }, {}, { tables: [{ at: 'D1:G4', rowInput: 'A2', colInput: 'A1' }] });
    [0.09, 0.1, 0.11].forEach((r, i) => [0.02, 0.03, 0.04].forEach((g, j) => expect(b.value({ sheet: M, row: 1 + i, col: 4 + j })).toBeCloseTo(worth(r, g), 9)));
    expect([value(b, 'A1'), value(b, 'A5'), b.typed(at('F3'))]).toEqual([0.1, worth(0.1, 0.03), '{=TABLE(A2,A1)}']);
    set(b, { A3: 200, E1: 0.01 });
    expect(b.value(at('E2'))).toBeCloseTo(worth(0.09, 0.01, 200), 9);
    expect(b.value(at('G4'))).toBeCloseTo(worth(0.11, 0.04, 200), 9);
    b.undo();
    expect(b.value(at('G4'))).toBeCloseTo(worth(0.11, 0.04), 9);
  });
  it('run one input down the side or along the top, with several formulas', () => {
    const down = bookOf({ ...model, E1: '=A5', F1: '=A4', D2: 0.09, D3: 0.12 }, {}, { tables: [{ at: 'D1:F3', colInput: 'A1' }] });
    expect(down.value(at('E3'))).toBeCloseTo(worth(0.12, 0.03), 9);
    expect(down.value(at('F2'))).toBeCloseTo(worth(0.09, 0.03) + 300, 9);
    const along = bookOf({ ...model, D2: '=A5', E1: 0.01, F1: 0.02 }, {}, { tables: [{ at: 'D1:F2', rowInput: 'A2' }] });
    expect(along.value(at('F2'))).toBeCloseTo(worth(0.1, 0.02), 9);
  });
  it('can feed other formulas, and show an error only where there is one', () => {
    const b = bookOf({ ...model, D1: '=A5', E1: 0.03, F1: 0.1, D2: 0.09, D3: 0.1, H1: '=MAX(E2:E3)' }, {}, { tables: [{ at: 'D1:F3', rowInput: 'A2', colInput: 'A1' }] });
    expect(value(b, 'F3')).toBe('#DIV/0!');
    expect(b.value(at('H1'))).toBeCloseTo(worth(0.09, 0.03), 9);
  });
  it('work on a model that goes round in circles', () => {
    const b = bookOf({ A1: 0.1, A2: '=100-A3', A3: '=A2*A1', D1: '=A3', D2: 0.2, D3: 0.5 , E1: '=A3' }, { iterate: { max: 200, change: 1e-10 } }, { tables: [{ at: 'D1:E3', colInput: 'A1' }] });
    // A3 = (100 - A3) * r, so A3 = 100 r / (1 + r).
    expect(b.value(at('E2'))).toBeCloseTo(100 * 0.2 / 1.2, 7);
    expect(b.value(at('E3'))).toBeCloseTo(100 * 0.5 / 1.5, 7);
    expect(b.value(at('A3'))).toBeCloseTo(10 / 1.1, 7);
  });
  it('can be made and cleared, and typed over once they are gone', () => {
    const b = bookOf({ ...model, D1: '=A5', E1: 0.03, D2: 0.09, E2: 'old' });
    b.edit('Table', (e) => e.table(range('D1:E2', M), at('A2'), at('A1')));
    expect(b.value(at('E2'))).toBeCloseTo(worth(0.09, 0.03), 9);
    b.undo();
    expect([value(b, 'E2'), b.layout(M).tables]).toEqual(['old', undefined]);
    b.redo();
    expect(b.toData().sheets[0].tables).toEqual([{ at: 'D1:E2', rowInput: 'A2', colInput: 'A1' }]);
    expect(b.edit('Table', (e) => e.table(range('D1:E2', M), at('A2'), ref('Other!A1'))).refused).toMatch(/same sheet/);
  });
  it('agree with typing each pair of inputs in by hand', () => {
    const b = bookOf({ ...model, D1: '=A5', E1: 0.01, F1: 0.02, G1: 0.035, D2: 0.08, D3: 0.095 }, {}, { tables: [{ at: 'D1:G3', rowInput: 'A2', colInput: 'A1' }] }), by = bookOf(model);
    for (const r of [1, 2]) for (const c of [4, 5, 6]) { set(by, { A1: b.value({ sheet: M, row: r, col: 3 }) as number, A2: b.value({ sheet: M, row: 0, col: c }) as number }); expect(b.value({ sheet: M, row: r, col: c })).toBe(by.value(at('A5'))); }
  });
});

it('finds a sensitivity table that feeds itself every time, whichever part of it has to be worked out', () => {
  // B4 reads C3, which is an answer of the table, and the table needs B4. Row 2 has nothing to do with that, but a table is one piece, so all of it goes round.
  const cells: Cells = { A1: 1, C1: 5, B2: '=A1*2', B3: '=A1*3', B4: '=C3' }, tables = [{ at: 'B1:C4', rowInput: 'A1' }];
  const b = bookOf(cells, {}, { tables }), seen = () => ['C2', 'C3', 'C4'].map((c) => value(b, c));
  expect([seen(), b.loops().length > 0]).toEqual([['#CIRC!', '#CIRC!', '#CIRC!'], true]);
  set(b, { B2: '=A1*4' });
  expect(seen()).toEqual(['#CIRC!', '#CIRC!', '#CIRC!']);
  set(b, { B4: '=A1*5' });
  expect([seen(), b.loops()]).toEqual([[20, 15, 25], []]);
  // And back again: only B4 changes, and all of the table goes with it.
  set(b, { B4: '=C3' });
  expect(seen()).toEqual(['#CIRC!', '#CIRC!', '#CIRC!']);
  // An edit that is refused halfway leaves every answer as it was, and tells nobody.
  set(b, { B4: '=A1*5' });
  let told = 0, halfway: unknown = null;
  b.on(() => told++);
  const refused = b.edit('Two things', (e) => { e.set(at('B2'), 99); halfway = value(b, 'C2'); e.set(at('C3'), 1); });
  expect([halfway, refused.refused, refused.cells, seen(), told]).toEqual([99, expect.stringMatching(/sensitivity table/), [], [20, 15, 25], 0]);
});

it('tries other inputs without touching the book', () => {
  const b = bookOf({ A1: 1, A2: '=A1*2', A3: '=A2+B9' }), before = b.toData();
  expect(b.whatIf([[at('A1'), 10], [at('B9'), 5]], [at('A3'), at('A2'), at('Z1')])).toEqual([25, 20, null]);
  expect([value(b, 'A3'), b.toData(), b.canUndo, b.used(M)]).toEqual([2, before, null, { sheet: M, top: 0, left: 0, bottom: 2, right: 0 }]);
  // A formula can be replaced by a number too.
  expect(b.whatIf([[at('A2'), 7]], [at('A3')])).toEqual([7]);
  expect(value(b, 'A2')).toBe(2);
});

describe('speed', () => {
  /** Processor time in milliseconds. The clock on the wall would also count whatever else the machine is busy with. */
  const spent = (): number => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; };
  const best = (work: () => void): number => { let least = Infinity; for (let i = 0; i < 6; i++) { const t = spent(); work(); least = Math.min(least, spent() - t); } return least; };
  it('10,000 formulas are worked out in under a tenth of a second', () => {
    const cells: SheetData['cells'] = { B1: [0.05] };
    for (let r = 2; r <= 501; r++) { cells[`B${r}`] = [r]; for (let c = 2; c < 22; c++) cells[`${colName(c)}${r}`] = [`=${colName(c - 1)}${r}*(1+$B$1)+${r > 2 ? `${colName(c)}${r - 1}` : '1'}*0.001`]; }
    const b = new Book({ v: 1, sheets: [{ name: M, cells }] });
    let rate = 0.05, moved = 0;
    expect(best(() => { rate += 0.001; moved = b.edit('Rate', (e) => e.set(at('B1'), rate)).cells.length; })).toBeLessThan(100);
    expect(moved).toBe(10_001);
  });
  it('a book of 5,000 cells opens in under a tenth of a second', () => {
    const cells: SheetData['cells'] = {};
    for (let r = 1; r <= 250; r++) for (let c = 0; c < 20; c++) cells[`${colName(c)}${r}`] = r % 10 === 0 ? [`=SUM(${colName(c)}${r - 9}:${colName(c)}${r - 1})`] : c > 2 ? [`=${colName(c - 1)}${r}*1.01+IF($A$1>0,1,2)`] : [r * c];
    expect(best(() => { new Book({ v: 1, sheets: [{ name: M, cells }] }); })).toBeLessThan(100);
  });
  it('a chain of 10,000 cells does not run out of stack, whichever way it is written', () => {
    const down: Cells = { A1: 1 }, up: Cells = { A10000: 1 };
    for (let r = 2; r <= 10_000; r++) { down[`A${r}`] = `=A${r - 1}+1`; up[`A${r - 1}`] = `=A${r}+1`; }
    expect([value(bookOf(down), 'A10000'), value(bookOf(up), 'A1')]).toEqual([10_000, 10_000]);
  });
});
