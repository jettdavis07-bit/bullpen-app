/** The rules behind the keys: what cannot be changed, the blanks of a lab, formulas that point at other sheets or cannot be read, and what copying hands to other programs. */
import { describe, expect, it } from 'vitest';
import { a1, Book, blanked, buildBook, cell, entry, ref, row, sheet, show, table } from '~/sheet/engine';
import { formatName, FORMATS, withDecimals } from '~/sheet/ui/formats';
import { inFormat, spoken } from '~/sheet/ui/says';
import { linesOf, reveal, Shape, type Sizes } from '~/sheet/ui/shape';
import { SheetState, type Told } from '~/sheet/ui/state';
import { closed, takesRef, wordEnd } from '~/sheet/ui/typing';
import { chosen, hit, play, sheetOf, shown, stateOf, typed, where, type Cells } from './hands';

const MODEL: Cells = { A1: 'Year', B1: 2026, C1: 2027, D1: 2028, A2: 'Revenue', B2: 100, C2: 110, D2: 121, A3: 'Costs', B3: 60, C3: 66, D3: 72.6 };
const LOAN = buildBook({
  years: { past: [2026], ahead: [2027, 2028] },
  sheets: [
    sheet('Inputs', [cell('tax', 'Tax rate', 0.25, { style: 'percent', name: 'tax_rate' }), row('growth', 'Growth', [0.08, 0.07], 'percent')]),
    sheet('Model', [row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [500] }), row('taxes', 'Taxes', '=revenue*tax'), row('left', 'Left', '=revenue-taxes', 'total')]),
  ],
});

describe('what cannot be changed', () => {
  it('a sheet that is only for reading refuses everything that changes it, and says so', () => {
    for (const keys of ['5', '=', 'F2', 'Delete', 'Backspace', 'Ctrl+B', 'Ctrl+X', 'Ctrl+D', 'Alt h 0', 'Ctrl+;', 'Alt+=', 'Alt h o i', 'Shift+F11', 'Alt h i r', 'Alt w f f']) {
      const s = stateOf(MODEL, { start: 'C3', still: true }), before = JSON.stringify(s.book.toData());
      play(s, keys);
      expect(s.typing, keys).toBeNull();
      expect(JSON.stringify(s.book.toData()), keys).toBe(before);
      expect(s.say ?? '', keys).toMatch(/here to read/);
    }
  });
  it('but it can be looked at, selected and copied', () => {
    const s = play(stateOf(MODEL, { start: 'B2', still: true }), 'Shift+Right Ctrl+C Ctrl+`');
    expect(chosen(s)).toBe('B2:C2');
    expect(s.copied?.text).toBe('100\t110\r\n');
    expect(s.showsFormulas).toBe(true);
    expect(s.say).toBeNull();
  });
  it('a fixed cell says that it is fixed, and stays', () => {
    const s = play(stateOf(MODEL, { start: 'B2', layout: { locked: ['A1:D2'] } }), '7');
    expect(s.typing).toBeNull();
    expect(s.say).toBe('B2 is fixed and cannot be changed.');
    play(s, 'Down 7 Enter');
    expect(typed(s, 'B3')).toBe('7');
    expect(play(s, 'Up Up Delete').say).toBeTruthy();
    expect(typed(s, 'B2')).toBe('100');
  });
});

describe('a lab with blanks', () => {
  const lab = () => { const b = blanked(LOAN, ['taxes', ['left', 2028]], { lock: true }), s = new SheetState(new Book(b.data), { wanted: b.blanks }); return { s, blanks: b.blanks.map((r) => a1(r)) }; };
  it('goes round the cells that are still empty', () => {
    const { s, blanks } = lab();
    expect(s.missing.map((r) => a1(r))).toEqual(blanks);
    s.nextMissing();
    expect([s.sheet, where(s)]).toEqual(['Model', blanks[0]]);
    s.nextMissing();
    expect(where(s)).toBe(blanks[1]);
    play(s, '5 Enter');
    expect(s.missing.map((r) => a1(r))).toEqual(blanks.filter((b) => b !== blanks[1]));
    for (let i = 0; i < blanks.length; i++) s.nextMissing();
    expect(s.missing.some((r) => a1(r) === where(s))).toBe(true);
  });
  it('Tab goes to the next cell that is open, over the fixed ones', () => {
    const { s, blanks } = lab(), order = [...blanks];
    s.select(ref(order[0], 'Model'));
    play(s, '1 Tab');
    expect(where(s)).toBe(order[1]);
    play(s, 'Shift+Tab');
    expect(where(s)).toBe(order[0]);
  });
  it('gives the answers of the whole model once everything is typed in', () => {
    const { s } = lab(), at = (k: string, y: number) => LOAN.at(k, y);
    // Past the blanks: revenue 500 grows by 8% and then 7%, a quarter goes to taxes.
    s.select(at('taxes', 2026)); play(s, '= Up *tax Tab Tab');
    s.select(at('taxes', 2027)); play(s, '= Up *tax Tab Enter');
    s.select(at('taxes', 2028)); play(s, '= Up *tax Tab Enter');
    s.select(at('left', 2028)); play(s, '= Up Up - Up Enter');
    expect(s.missing).toEqual([]);
    expect(s.book.value(at('taxes', 2027))).toBeCloseTo(135, 9);
    expect(s.book.value(at('left', 2028))).toBeCloseTo(500 * 1.08 * 1.07 * 0.75, 9);
  });
});

describe('formulas while they are typed', () => {
  const two = () => stateOf(MODEL, { sheets: [sheetOf('Inputs', { A1: 'Rate', B1: 0.1, B2: 0.2 }), sheetOf('Net debt', { A1: 5 })], names: { tax_rate: 'Inputs!$B$1' }, start: 'B5' });
  it('points at a cell on another sheet and comes back', () => {
    const s = play(two(), '= Up Up * Ctrl+Alt+PageDown');
    expect([s.sheet, s.mode]).toEqual(['Inputs', 'Enter']);
    play(s, 'Right');
    expect(s.typing?.text).toBe('=B3*Inputs!B1');
    expect(s.mode).toBe('Point');
    play(s, 'Down Enter');
    expect([s.sheet, where(s), typed(s, 'B5')]).toEqual(['Model', 'B6', '=B3*Inputs!B2']);
  });
  it('puts quotes around a sheet name with a space', () => { expect(typed(play(two(), '= Ctrl+Alt+PageDown Ctrl+Alt+PageDown Down Up Enter'), 'B5')).toBe("='Net debt'!A1"); });
  it('a press on a cell writes its address, and Shift makes a range of it', () => {
    const s = play(two(), '=SUM(');
    s.press({ row: 1, col: 1 });
    expect(s.typing?.text).toBe('=SUM(B2');
    s.press({ row: 1, col: 3 }, true);
    expect(s.typing?.text).toBe('=SUM(B2:D2');
    s.press({ row: 2, col: 1 });
    s.drag({ row: 2, col: 2 });
    expect(s.typing?.text).toBe('=SUM(B3:C3');
    play(s, ', '); s.pressHead('cols', 2);
    expect(s.typing?.text).toBe('=SUM(B3:C3,C:C');
    play(s, ') Enter');
    expect(typed(s, 'B5')).toBe('=SUM(B3:C3,C:C)');
  });
  it('a press on a cell puts down anything that is not waiting for one', () => {
    const s = play(two(), '12');
    expect(s.press({ row: 0, col: 0 })).toBe(true);
    expect([typed(s, 'B5'), where(s)]).toEqual(['12', 'A1']);
  });
  it('offers functions and names, and Tab takes the chosen one', () => {
    const s = play(two(), '=B2*tax');
    expect(s.offered?.list.map((x) => x.name)).toContain('tax_rate');
    play(s, 'Tab');
    expect(s.typing?.text).toBe('=B2*tax_rate');
    play(s, '+su');
    const names = s.offered!.list.map((x) => x.name);
    for (let i = 0; i < names.indexOf('SUM'); i++) hit(s, 'Down');
    play(s, 'Tab');
    expect(s.typing?.text).toBe('=B2*tax_rate+SUM(');
    expect(s.points).toBe(true);
  });
  it('Esc sends the suggestions away first, and then the entry', () => {
    const s = play(two(), '=su');
    expect(s.offered).not.toBeNull();
    play(s, 'Esc');
    expect([s.offered, s.typing?.text]).toEqual([null, '=su']);
    play(s, 'Esc');
    expect([s.typing, typed(s, 'B5')]).toEqual([null, '']);
  });
  it('a formula that cannot be read stays, with a sentence, and nothing is put down', () => {
    const s = play(two(), '=B2* Enter');
    expect(s.typing?.text).toBe('=B2*');
    expect(s.typing?.trouble?.say).toMatch(/^[A-Z].*\.$/);
    expect([typed(s, 'B5'), where(s), s.mode]).toEqual(['', 'B5', 'Edit']);
    expect([s.settle(), s.press({ row: 0, col: 0 }), where(s)]).toEqual([false, false, 'B5']);
    play(s, 'End 2');
    expect(s.typing?.trouble).toBeNull();
    play(s, 'Enter');
    expect([typed(s, 'B5'), shown(s, 'B5')]).toEqual(['=B2*2', '200']);
  });
  it('a second Enter takes the corrected formula when there is one', () => {
    const s = play(two(), '=B2x2 Enter');
    if (s.typing?.trouble?.fix) { const { fix } = s.typing.trouble; play(s, 'Enter'); expect(typed(s, 'B5')).toBe(fix); }
    const t = play(two(), '=(B2+B3)) Enter');
    expect(t.typing?.trouble?.fix).toBe('=(B2+B3)');
    play(t, 'Enter');
    expect([typed(t, 'B5'), shown(t, 'B5'), where(t)]).toEqual(['=(B2+B3)', '160', 'B6']);
  });
  it.each([['=', true], ['=B2+', true], ['=B2', false], ['=SUM(', true], ['=SUM(B2,', true], ['=SUM(B2)', false], ['5', false], ['+', true], ['-', true], ['-5', false], ['=B2%', false], ['=5%*', true], ['="a"&', true], ['=B2 ', false], ['Up', false]])('after %s a cell can be pointed at: %s', (text, yes) => {
    expect(takesRef({ text, from: text.length, to: text.length })).toBe(yes);
  });
  it('does not point in the middle of a word or against the next one', () => {
    expect(takesRef({ text: '=B2+C3', from: 4, to: 4 })).toBe(false);
    expect(takesRef({ text: '=B2+ C3', from: 4, to: 4 })).toBe(true);
    expect(takesRef({ text: '="a + b"', from: 5, to: 5 })).toBe(false);
  });
  it('closes one bracket and no more', () => { expect([closed('=SUM(B2:B3'), closed('=SUM((B2'), closed('(5'), closed('=SUM(B2)')]).toEqual(['=SUM(B2:B3)', '=SUM((B2', '(5', '=SUM(B2)']); });
  it('Ctrl and an arrow go over whole words', () => { expect([wordEnd('=SUM(B2:B3)', 1, 1), wordEnd('=SUM(B2:B3)', 11, -1), wordEnd('Net sales', 9, -1), wordEnd('Net sales', 4, -1)]).toEqual([4, 10, 4, 0]); });
});

describe('copying', () => {
  const BLOCK: Cells = { B2: 'Revenue', C2: 1234.5, D2: -12.25, B3: 'Says "no", twice', C3: 0.125, D3: true, B4: 'two\nlines', D4: '=C2*2', C5: '=NA()' };
  it('a block copied out and pasted back as text has the same values', () => {
    const s = play(stateOf(BLOCK, { start: 'B2' }), 'Shift+Right Shift+Right Shift+Down Shift+Down Shift+Down'), out = s.copy()!;
    const t = stateOf({}, { start: 'F10' });
    t.pasteOutside(out.text);
    expect(chosen(t)).toBe('F10:H13');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) expect(t.book.value({ sheet: 'Model', row: 9 + r, col: 5 + c }), `${r},${c}`).toEqual(s.book.value({ sheet: 'Model', row: 1 + r, col: 1 + c }));
  });
  it('knows its own copy from something copied elsewhere', () => {
    const s = play(stateOf(MODEL, { start: 'B2' }), 'Shift+Right Ctrl+C');
    expect([s.isOwn('100\t110'), s.isOwn('100\t110\r\n'), s.isOwn('100\t111')]).toEqual([true, true, false]);
    play(s, 'Down 5 Enter');
    expect([s.copied, s.isOwn('100\t110')]).toEqual([null, false]);
  });
  it('a cut moves the references to what was cut, on every sheet', () => {
    const s = stateOf({ ...MODEL, B5: '=B2-B3' }, { sheets: [sheetOf('Other', { A1: '=Model!B2*2' })], start: 'B2' });
    play(s, 'Ctrl+X Down Down Down Down Down Right Ctrl+V');
    expect([typed(s, 'C7'), typed(s, 'B2'), typed(s, 'B5'), s.book.typed(ref('A1', 'Other'))]).toEqual(['100', '', '=C7-B3', '=Model!C7*2']);
    expect(s.copied).toBeNull();
  });
  it('what was cut can only be pasted whole, and pasting nothing says so', () => {
    expect(play(stateOf(MODEL, { start: 'B2' }), 'Ctrl+X Down Alt h v v').say).toBe('What was cut can only be pasted whole.');
    expect(play(stateOf(MODEL, { start: 'B2' }), 'Alt h v v').say).toBe('Copy something first.');
  });
  it('takes numbers with dollar signs, percents and brackets as numbers', () => {
    const s = stateOf({}, { start: 'A1' });
    s.pasteOutside('$1,200.50\t12.5%\t(300)\nRevenue\t2027\t');
    expect(['A1', 'B1', 'C1', 'A2', 'B2'].map((k) => s.book.value(ref(k, 'Model')))).toEqual([1200.5, 0.125, -300, 'Revenue', 2027]);
  });
});

describe('looks', () => {
  it.each([
    [undefined, 1, '1080', '0.0'], [undefined, 1, '1.25', '0.000'], [undefined, -1, '1.25', '0.0'], [undefined, -1, '5', '0'],
    ['0.0%', 1, '', '0.00%'], ['0.0%', -1, '', '0%'], ['0%', -1, '', '0%'], ['0%', 1, '', '0.0%'],
    ['#,##0.0_);(#,##0.0)', 1, '', '#,##0.00_);(#,##0.00)'], ['#,##0.0_);(#,##0.0)', -1, '', '#,##0_);(#,##0)'], ['#,##0_);(#,##0);"-"', 1, '', '#,##0.0_);(#,##0.0);"-"'],
    ['0.0x', 1, '', '0.00x'], ['"0.0 not me" 0.0', 1, '', '"0.0 not me" 0.00'], ['d-mmm-yy', 1, '', 'd-mmm-yy'], ['@', 1, '', '@'], ['0.00E+00', -1, '', '0.0E+00'],
  ] as const)('%s with %i decimal (showing %s) becomes %s', (num, by, text, want) => { expect(withDecimals(num, by, text)).toBe(want); });
  it('one decimal more and one fewer brings every offered format back', () => {
    for (const { num, name } of FORMATS) if (num) expect(withDecimals(withDecimals(num, 1), -1), name).toBe(num);
  });
  it('knows what to call a format', () => { expect([formatName(undefined), formatName('#,##0.00'), formatName('0%'), formatName('0.000')]).toEqual(['General', 'Number', 'Percent', 'Custom']); });
  it('Alt H 0 and Alt H 9 change what is shown, and never the number', () => {
    const s = play(stateOf({ B2: 1.256 }, { start: 'B2' }), 'Alt h 9');
    expect([shown(s, 'B2'), typed(s, 'B2')]).toEqual(['1.26', '1.256']);
    expect(shown(play(s, 'Alt h 0'), 'B2')).toBe('1.256');
  });
  it('F4 does the last look again', () => {
    const s = play(stateOf(MODEL, { start: 'B2' }), 'Ctrl+B Down F4');
    expect(s.book.look(ref('B3', 'Model')).bold).toBe(true);
    expect(play(stateOf(MODEL, { start: 'B2' }), 'F4').say).toBe('There is nothing to repeat yet.');
  });
  it('bold goes off when the active cell has it', () => { expect(play(stateOf(MODEL, { start: 'B2' }), 'Ctrl+B Shift+Right Ctrl+B').book.look(ref('C2', 'Model')).bold).toBeFalsy(); });
  it('a total gets its lines, and they come off again', () => {
    const s = play(stateOf(MODEL, { start: 'B3' }), 'Shift+Right Alt h b u'), look = (k: string) => { const { top, bottom } = s.book.look(ref(k, 'Model')); return [top, bottom]; };
    expect([look('B3'), look('C3'), look('D3')]).toEqual([['thin', 'double'], ['thin', 'double'], [undefined, undefined]]);
    play(s, 'Ctrl+Shift+-');
    expect(look('B3')).toEqual([undefined, undefined]);
  });
  it('fits a column that was too narrow', () => {
    const s = play(stateOf({ B2: 123456789.12 }, { start: 'B2', layout: { widths: { B: 5 } } }), 'Ctrl+Shift+1');
    const drawn = () => s.book.view(s.range)[0].text;
    expect(drawn()).toMatch(/^#+$/);
    play(s, 'Alt h o i');
    expect(drawn()).toBe('123,456,789.12');
  });
});

describe('rows, columns and sheets', () => {
  it('Ctrl+Shift+= asks what to insert, and a letter with Enter answers', () => {
    const s = play(stateOf(MODEL, { start: 'B2' }), 'Ctrl+Shift+=');
    expect(s.ask?.kind === 'letters' && s.ask.options.map((o) => o.letter)).toEqual(['R', 'C']);
    play(s, 'r Enter');
    expect([s.ask, typed(s, 'B3'), typed(s, 'B2')]).toEqual([null, '100', '']);
  });
  it('with whole rows selected it does not ask', () => { const s = play(stateOf(MODEL, { start: 'B2' }), 'Shift+Space Ctrl+-'); expect([s.ask, typed(s, 'B2')]).toEqual([null, '60']); });
  it('arrows step over a group that is folded away', () => {
    const s = play(stateOf(MODEL, { start: 'B2' }), 'Shift+Space Alt+Shift+Right Alt a h');
    expect(s.book.layout('Model').groups?.rows).toEqual([[1, 1, true]]);
    s.select(ref('B1', 'Model'));
    expect(where(play(s, 'Down'))).toBe('B3');
    expect(where(play(s, 'Up'))).toBe('B1');
    s.select(ref('B3', 'Model'));
    play(s, 'Alt a j');
    expect(where(play(s, 'Up'))).toBe('B2');
  });
  it('freezes at the active cell and lets go again', () => {
    const s = play(stateOf(MODEL, { start: 'B2' }), 'Alt w f f');
    expect(s.book.layout('Model').freeze).toBe('B2');
    expect(where(play(s, 'Down Right Ctrl+Home'))).toBe('B2');
    expect(play(s, 'Alt w f f').book.layout('Model').freeze).toBeFalsy();
    expect(play(stateOf(MODEL, { start: 'A1' }), 'Alt w f f').say).toMatch(/such as B2/);
  });
  it('each sheet remembers where somebody was', () => {
    const s = stateOf(MODEL, { sheets: [sheetOf('Inputs', { A1: 1 })], start: 'C3' });
    play(s, 'Shift+Right Ctrl+Alt+PageDown Down Down Ctrl+Alt+PageUp');
    expect([s.sheet, where(s), chosen(s)]).toEqual(['Model', 'C3', 'C3:D3']);
    expect(where(play(s, 'Ctrl+Alt+PageDown'))).toBe('A3');
  });
});

describe('going places', () => {
  const s = () => stateOf({ ...MODEL, B5: '=B2-B3', C5: '=B5*2' }, { names: { net: 'Model!$B$5' }, start: 'B5' });
  it('goes to an address, a range or a name, and says when there is none', () => {
    const t = s();
    expect([t.goTo('c3'), where(t)]).toEqual([true, 'C3']);
    expect([t.goTo('B2:D3'), chosen(t)]).toEqual([true, 'B2:D3']);
    expect([t.goTo('NET'), where(t)]).toEqual([true, 'B5']);
    expect([t.goTo('nowhere'), where(t)]).toEqual([false, 'B5']);
    expect(t.say).toBe('There is no cell or name called nowhere in this book.');
  });
  it('Ctrl and a square bracket follow the formula both ways', () => {
    const t = play(s(), 'Ctrl+[');
    expect(chosen(t)).toBe('B2');
    expect(t.say).toBe('It also reads B3.');
    expect(chosen(play(t, 'Ctrl+]'))).toBe('B5');
    expect(play(t, 'Ctrl+] Ctrl+]').say).toBe('No formula reads this cell.');
  });
  it('gives a selection a name that formulas can use', () => {
    const t = play(s(), 'Up Up Up Shift+Down');
    expect(t.nameIt('both')).toBe(true);
    play(t, 'Ctrl+Home Down Down Down Down Down Down Down =SUM(both) Enter');
    expect(shown(t, 'A8')).toBe('160');
  });
});

describe('telling', () => {
  it('says every command with where it left the selection', () => {
    const s = stateOf(MODEL, { start: 'B2' }), told: Told[] = [];
    s.watch((t) => told.push(t));
    play(s, 'Ctrl+Shift+Right Ctrl+B 5 Enter');
    expect(told.map((t) => [t.id, t.by, a1(t.range)])).toEqual([['select-edge-right', 'keys', 'B2:D2'], ['bold', 'keys', 'B2:D2'], ['enter', 'keys', 'B2:D2']]);
  });
  it('reads the active cell out the way the brief asks', () => {
    const book = new Book(LOAN.data), at = LOAN.at('left', 2028);
    // 500 grows by 8% and 7%, less a quarter: 433.35
    expect(spoken(book, at)).toBe(`${a1(at)}, Left, 2028E, 433.4, formula`);
    const lab = blanked(LOAN, ['taxes'], { lock: true }), b = new Book(lab.data);
    expect(spoken(b, lab.blanks[0], { wanted: true })).toMatch(/Taxes.*empty, to fill in$/);
    expect(spoken(b, LOAN.at('revenue', 2027))).toMatch(/fixed$/);
    expect(spoken(new Book({ v: 1, sheets: [sheetOf('Model', {})] }), ref('C4', 'Model'))).toBe('C4, empty');
  });
  it('writes sums in the format of the cells', () => { expect([inFormat(0.125, { num: '0.0%' }), inFormat(1234.5, { num: '#,##0.0_);(#,##0.0)' }), inFormat(1234.5, {}), inFormat(46418.5, { num: 'd-mmm-yy' })]).toEqual(['12.5%', '1,234.5', '1234.5', show(46418.5).text]); });
});

describe('where things are on the screen', () => {
  const sizes: Sizes = { row: 24, digit: 7, pad: 5, most: 300 }, book = new Book({ v: 1, sheets: [sheetOf('Model', MODEL, { widths: { A: 30, C: 0, D: 100 }, groups: { rows: [[2, 4, true], [6, 8]], cols: [[5, 6, true]] }, freeze: 'B2' })] }), s = new Shape(book, 'Model', sizes);
  it('adds up the widths, with what is folded away taking no room', () => {
    // A is 30 digits of 7 and two pads of 5. B has the standard width of 8.43: 59 and 10. C is hidden, D stops at the widest.
    expect([s.colW(0), s.colW(1), s.colW(2), s.colW(3), s.colW(4), s.colW(5), s.colW(6), s.colW(7)]).toEqual([220, 69, 0, 300, 69, 0, 0, 69]);
    expect([s.colX(3), s.colX(7)]).toEqual([289, 658]);
    expect([s.rowY(2), s.rowY(5), s.rowY(9), s.rowH(3), s.rowH(7)]).toEqual([48, 48, 144, 0, 24]);
    expect(s.frozen).toEqual({ row: 1, col: 1 });
  });
  it('finds the cell under any place', () => {
    for (let c = 0; c < 60; c++) if (s.colW(c)) { expect(s.colAt(s.colX(c)), `left edge of ${c}`).toBe(c); expect(s.colAt(s.colX(c + 1) - 1), `right edge of ${c}`).toBe(c); }
    for (let r = 0; r < 60; r++) if (s.rowH(r)) { expect(s.rowAt(s.rowY(r)), `top of ${r}`).toBe(r); expect(s.rowAt(s.rowY(r) + 23), `bottom of ${r}`).toBe(r); }
    expect([s.colAt(1e9), s.rowAt(1e9)]).toEqual([16383, 1048575]);
  });
  it('scrolls as little as it can', () => {
    // A window of 100 with 20 of it covered: what is inside stays, what is below comes just into view, what is above goes under the frozen rows.
    expect([reveal(50, 100, 20, 80, 104), reveal(0, 100, 20, 200, 224), reveal(200, 100, 20, 210, 234), reveal(10, 100, 20, 0, 24)]).toEqual([50, 124, 190, 0]);
  });
});

describe('a heading of two lines', () => {
  const long = (t: string): number => t.length, sizes: Sizes = { row: 20, digit: 7, pad: 5, most: 300 };
  const book = new Book(buildBook({ sheets: [sheet('Model', [cell('tax', 'Tax rate', 0.25, 'percent'), table('pay', 'Payment', [{ key: 'worth', label: 'Years times worth' }, { key: 'paid', label: 'Paid' }], [entry('one', 'First', { worth: 1, paid: 2 }), entry('two', 'Second', { worth: 3, paid: 4 })])])] }).data);
  it('breaks between words, and a long word gets a line of its own', () => {
    expect([linesOf('Years times worth', 17, long), linesOf('Years times worth', 11, long), linesOf('Years times worth', 10, long), linesOf('Uncollateralized loans', 5, long), linesOf('', 5, long)]).toEqual([1, 2, 3, 2, 1]);
  });
  it('makes its row higher, moves what is below down, and the cell under any place is still the one that is drawn there', () => {
    const s = new Shape(book, 'Model', sizes), used = book.used('Model')!, rows = s.rows(0, used.bottom + 3), tall = rows.filter((r) => s.rowH(r) > 20);
    expect(tall).toHaveLength(1);
    const [r] = tall;
    expect(book.typed({ sheet: 'Model', row: r, col: 0 })).toBe('Payment');
    // Lines are 14 apart in a row of 20, so two of them need 34.
    expect([s.rowH(r), s.rowY(r), s.rowY(r + 1), s.rowY(r + 2)]).toEqual([34, r * 20, r * 20 + 34, r * 20 + 54]);
    for (let y = 0; y < s.rowY(used.bottom + 2); y++) { const at = s.rowAt(y); expect(y >= s.rowY(at) && y < s.rowY(at) + s.rowH(at), `${y} is in row ${at}`).toBe(true); }
    expect(s.bands(rows).map((b) => [b.y, b.each])).toEqual([[0, 20], [r * 20, 34], [r * 20 + 34, 20]]);
    expect(s.bands(rows).reduce((n, b) => n + b.h, 0)).toBe(s.rowY(rows.at(-1)! + 1));
  });
});
