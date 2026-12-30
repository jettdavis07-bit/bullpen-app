/**
 * What the hands do and where that leaves the sheet, key by key. The expected results are how Excel for Windows behaves, from Microsoft's help pages and from
 * using it. Where that was not certain the test says so.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { a1, ref } from '~/sheet/engine';
import { setClock } from '~/core/time';
import { chosen, play, sheetOf, shown, stateOf, typed, where, type Cells } from './hands';

/** Three years of revenue and costs, with an empty row under them and a second block further down. */
const MODEL: Cells = { A1: 'Year', B1: 2026, C1: 2027, D1: 2028, A2: 'Revenue', B2: 100, C2: 110, D2: 121, A3: 'Costs', B3: 60, C3: 66, D3: 72.6, A6: 'Cash', B6: 5, C6: 6 };

interface Case { from: string; keys: string; at: string; range?: string; typed?: Record<string, string>; shows?: Record<string, string>; cells?: Cells }
const cases: Record<string, Case> = {
  // ---------------------------------------------------------------- moving
  'an arrow goes one cell on': { from: 'B2', keys: 'Down Right', at: 'C3' },
  'the edge of the sheet stops an arrow': { from: 'A1', keys: 'Up Left', at: 'A1' },
  'Ctrl and an arrow go to the end of the numbers': { from: 'B2', keys: 'Ctrl+Right', at: 'D2' },
  'then across the gap to the next number': { from: 'B3', keys: 'Ctrl+Down', at: 'B6' },
  'then to the last row of the sheet': { from: 'B6', keys: 'Ctrl+Down', at: 'B1048576' },
  'Home goes to the first column': { from: 'D3', keys: 'Home', at: 'A3' },
  'Ctrl+Home goes to the first cell': { from: 'D3', keys: 'Ctrl+Home', at: 'A1' },
  'Ctrl+End goes to the last cell in use': { from: 'A1', keys: 'Ctrl+End', at: 'D6' },
  'Enter goes down and Shift+Enter up': { from: 'B2', keys: 'Enter Enter Shift+Enter', at: 'B3' },
  'Tab goes right and Shift+Tab left': { from: 'B2', keys: 'Tab Tab Shift+Tab', at: 'C2' },
  // ---------------------------------------------------------------- selecting
  'Shift and an arrow stretch the selection': { from: 'B2', keys: 'Shift+Right Shift+Down', at: 'B2', range: 'B2:C3' },
  'and shrink it again past the start': { from: 'B2', keys: 'Shift+Right Shift+Left Shift+Left', at: 'B2', range: 'A2:B2' },
  'Ctrl+Shift takes the whole run': { from: 'B2', keys: 'Ctrl+Shift+Right Ctrl+Shift+Down', at: 'B2', range: 'B2:D3' },
  'Ctrl+Shift+Down follows the column where the selection began': { from: 'B1', keys: 'Shift+Right Shift+Right Shift+Right Ctrl+Shift+Down', at: 'B1', range: 'B1:E3' },
  'Shift+Home selects back to the first column': { from: 'C2', keys: 'Shift+Home', at: 'C2', range: 'A2:C2' },
  'Ctrl+Shift+End selects to the last cell in use': { from: 'B2', keys: 'Ctrl+Shift+End', at: 'B2', range: 'B2:D6' },
  'Ctrl+Space selects the column': { from: 'B2', keys: 'Ctrl+Space', at: 'B2', range: 'B:B' },
  'and the columns of a wider selection': { from: 'B2', keys: 'Shift+Right Ctrl+Space Shift+Right', at: 'B2', range: 'B:D' },
  'Shift+Space selects the row': { from: 'B2', keys: 'Shift+Space Shift+Down', at: 'B2', range: '2:3' },
  'Ctrl+A selects the block around the cell': { from: 'B2', keys: 'Ctrl+A', at: 'B2', range: 'A1:D3' },
  'and everything the second time': { from: 'B2', keys: 'Ctrl+A Ctrl+A', at: 'B2', range: 'A:XFD' },
  'an arrow leaves the selection from the active cell': { from: 'B2', keys: 'Shift+Right Shift+Right Down', at: 'B3', range: 'B3' },
  'Enter goes round inside a selection, column by column': { from: 'B2', keys: 'Shift+Right Shift+Down Enter Enter', at: 'C2', range: 'B2:C3' },
  'Tab goes round it row by row, and starts again at the end': { from: 'B2', keys: 'Shift+Right Shift+Down Tab Tab Tab Tab', at: 'B2', range: 'B2:C3' },
  'Shift+Tab goes round it the other way': { from: 'B2', keys: 'Shift+Right Shift+Down Shift+Tab', at: 'C3', range: 'B2:C3' },
  // ---------------------------------------------------------------- typing
  'a typed number replaces what was there, and Enter goes down': { from: 'B2', keys: '250 Enter', at: 'B3', typed: { B2: '250' } },
  'an arrow puts it down as well': { from: 'E2', keys: '133 Right', at: 'F2', typed: { E2: '133' } },
  'Esc throws it away': { from: 'B2', keys: '999 Esc', at: 'B2', typed: { B2: '100' } },
  'Enter goes back to the column where the run of Tabs began': { from: 'A8', keys: 'Tax Tab 1 Tab 2 Tab 3 Enter', at: 'A9', typed: { A8: 'Tax', B8: '1', C8: '2', D8: '3' } },
  'and the next row does the same': { from: 'B8', keys: '1 Tab 2 Enter 3 Tab 4 Enter', at: 'B10', typed: { B8: '1', C8: '2', B9: '3', C9: '4' } },
  'an arrow in between forgets where the run began': { from: 'A8', keys: '1 Tab 2 Right 3 Enter', at: 'C9', typed: { C8: '3' } },
  'a percentage goes in as one': { from: 'E2', keys: '12.5% Enter', at: 'E3', typed: { E2: '12.5%' }, shows: { E2: '12.50%' } },
  'Backspace empties the cell and starts typing': { from: 'B2', keys: 'Backspace 7 Enter', at: 'B3', typed: { B2: '7' } },
  'Delete empties every selected cell': { from: 'B2', keys: 'Shift+Right Delete', at: 'B2', range: 'B2:C2', typed: { B2: '', C2: '', D2: '121' } },
  'typing goes on in the active cell of a selection': { from: 'B8', keys: 'Shift+Down 1 Enter 2 Enter', at: 'B8', range: 'B8:B9', typed: { B8: '1', B9: '2' } },
  'Ctrl+Enter fills the selection': { from: 'E2', keys: 'Shift+Down 9 Ctrl+Enter', at: 'E2', range: 'E2:E3', typed: { E2: '9', E3: '9' } },
  // ---------------------------------------------------------------- changing what is there
  'F2 puts the caret at the end': { from: 'B2', keys: 'F2 5 Enter', at: 'B3', typed: { B2: '1005' } },
  'in there the arrows move the caret': { from: 'B2', keys: 'F2 Left Left Backspace 9 Enter', at: 'B3', typed: { B2: '900' } },
  'Home and End go to the ends of the text': { from: 'A2', keys: 'F2 Home x End y Enter', at: 'A3', typed: { A2: 'xRevenuey' } },
  'F2 a second time lets the arrows move on': { from: 'A2', keys: 'F2 F2 Right', at: 'B2', typed: { A2: 'Revenue' } },
  'while typing, F2 gives the arrows to the caret': { from: 'E2', keys: '13 F2 Left 2 Enter', at: 'E3', typed: { E2: '123' } },
  'Shift selects text and typing replaces it': { from: 'A2', keys: 'F2 Shift+Home Net_sales Enter', at: 'A3', typed: { A2: 'Net sales' } },
  // ---------------------------------------------------------------- pointing
  'after an equals sign the arrows point': { from: 'E2', keys: '= Left *1.05 Enter', at: 'E3', typed: { E2: '=D2*1.05' }, shows: { E2: '127.05' } },
  'the brief: one cell up, times 1.05': { from: 'B4', keys: '= Up *1.05 Enter', at: 'B5', typed: { B4: '=B3*1.05' }, shows: { B4: '63' } },
  'more arrows move the same reference': { from: 'B4', keys: '= Up Up - Up Enter', at: 'B5', typed: { B4: '=B2-B3' }, shows: { B4: '40' } },
  'every reference starts from the cell itself': { from: 'B4', keys: '= Up / Up Up Enter', at: 'B5', typed: { B4: '=B3/B2' }, shows: { B4: '0.6' } },
  'Ctrl jumps while pointing': { from: 'E3', keys: '= Ctrl+Left Enter', at: 'E4', typed: { E3: '=D3' } },
  'a range with Shift, inside a function': { from: 'B4', keys: '=SUM( Up Shift+Up ) Enter', at: 'B5', typed: { B4: '=SUM(B2:B3)' }, shows: { B4: '160' } },
  'a range with Ctrl and Shift': { from: 'E2', keys: '=SUM( Left Ctrl+Shift+Left ) Enter', at: 'E3', typed: { E2: '=SUM(A2:D2)' }, shows: { E2: '331' } },
  'a comma lets go of one and starts the next': { from: 'B4', keys: '=MAX( Up , Up Up ) Enter', at: 'B5', typed: { B4: '=MAX(B3,B2)' }, shows: { B4: '100' } },
  'F4 holds the reference that is being pointed at': { from: 'C4', keys: '= Up F4 *2 Enter', at: 'C5', typed: { C4: '=$C$3*2' }, shows: { C4: '132' } },
  'F4 again and again goes round the four kinds': { from: 'C4', keys: '= Up F4 F4 F4 Enter', at: 'C5', typed: { C4: '=$C3' } },
  'a plus sign starts a formula too': { from: 'B4', keys: '+ Up + Up Up Enter', at: 'B5', typed: { B4: '=+B3+B2' }, shows: { B4: '160' } },
  'a formula that was typed out is put down by an arrow': { from: 'B4', keys: '=B2 Down', at: 'B5', typed: { B4: '=B2' } },
  'a minus and a number is a number': { from: 'B4', keys: '-5 Down', at: 'B5', typed: { B4: '-5' } },
  'Backspace lets go of the reference and takes its last letter': { from: 'B4', keys: '= Up Backspace 2 Enter', at: 'B5', typed: { B4: '=B2' } },
  'the missing last bracket goes in by itself': { from: 'B4', keys: '=SUM( Up Shift+Up Enter', at: 'B5', typed: { B4: '=SUM(B2:B3)' } },
  'Tab while pointing puts it down and goes right': { from: 'B4', keys: '= Up Tab', at: 'C4', typed: { B4: '=B3' } },
  'F2 in the middle of pointing gives the arrows to the caret': { from: 'B4', keys: '= Up F2 Left Left - End *2 Enter', at: 'B5', typed: { B4: '=-B3*2' } },
  'F2 in an old formula, then a sign, then F2 again to point': { from: 'B4', keys: '=B2 Enter Up F2 - F2 Up Enter', at: 'B5', typed: { B4: '=B2-B3' }, shows: { B4: '40' } },
  // ---------------------------------------------------------------- filling and adding up
  'Alt+= adds up the numbers above': { from: 'B4', keys: 'Alt+= Enter', at: 'B5', typed: { B4: '=SUM(B1:B3)' } },
  'and an arrow points somewhere else': { from: 'E2', keys: 'Alt+= Left Shift+Left Enter', at: 'E3', typed: { E2: '=SUM(C2:D2)' }, shows: { E2: '231' } },
  'Alt+= adds up each column of a block at once': { from: 'B2', keys: 'Shift+Right Shift+Down Shift+Down Alt+=', at: 'B2', range: 'B2:C4', typed: { B4: '=SUM(B2:B3)', C4: '=SUM(C2:C3)' } },
  'Ctrl+D copies down with the references moving along': { from: 'E2', keys: '= Left *2 Enter Up Shift+Down Ctrl+D', at: 'E2', range: 'E2:E3', typed: { E3: '=D3*2' } },
  'Ctrl+D in one cell copies the one above': { from: 'C4', keys: 'Ctrl+D', at: 'C4', typed: { C4: '66' } },
  'Ctrl+R copies right': { from: 'B4', keys: '= Up Up - Up Enter Up Shift+Right Ctrl+R', at: 'B4', range: 'B4:C4', typed: { C4: '=C2-C3' } },
  'Ctrl+Enter fills a formula with its references moving along': { from: 'B4', keys: 'Shift+Right Shift+Right = Up Up - Up Ctrl+Enter', at: 'B4', range: 'B4:D4', typed: { B4: '=B2-B3', C4: '=C2-C3', D4: '=D2-D3' }, shows: { D4: '48.4' } },
  // ---------------------------------------------------------------- copying
  'copy and paste moves the references along': { from: 'B4', keys: '= Up Up Enter Up Ctrl+C Right Ctrl+V', at: 'C4', typed: { C4: '=C2' } },
  'a pasted block is selected': { from: 'B2', keys: 'Shift+Right Shift+Down Ctrl+C Ctrl+Down Down Down Ctrl+V', at: 'B5', range: 'B5:C6', typed: { B5: '100', C6: '66' } },
  'copying one cell onto many fills them': { from: 'B2', keys: 'Ctrl+C Down Down Down Down Down Down Shift+Right Shift+Down Ctrl+V', at: 'B8', range: 'B8:C9', typed: { B8: '100', C8: '100', B9: '100', C9: '100' } },
  'Enter pastes once, and stays': { from: 'B2', keys: 'Ctrl+C Right Right Right Enter', at: 'E2', typed: { E2: '100' } },
  'after that the next Enter goes down': { from: 'B2', keys: 'Ctrl+C Right Right Right Enter Enter', at: 'E3', typed: { E2: '100', E3: '' } },
  'a cut moves the cell, and formulas follow it': { from: 'B4', keys: '= Up Enter Up Up Ctrl+X Right Right Right Ctrl+V', at: 'E3', typed: { B3: '', E3: '60', B4: '=E3' } },
  'Alt H V V pastes the number without its formula': { from: 'B4', keys: '= Up Up - Up Enter Up Ctrl+C Down Alt h v v', at: 'B5', typed: { B5: '40' } },
  'Alt E S V Enter does it the old way': { from: 'B4', keys: '= Up Up - Up Enter Up Ctrl+C Down Alt e s v Enter', at: 'B5', typed: { B5: '40' } },
  'Ctrl+Alt+V, F and Enter pastes the formula': { from: 'B4', keys: '= Up Up Enter Up Ctrl+C Right Ctrl+Alt+V f Enter', at: 'C4', typed: { C4: '=C2' } },
  'swapped, a row becomes a column': { from: 'B2', keys: 'Ctrl+Shift+Right Ctrl+C Down Down Down Down Down Down Alt h v t', at: 'B8', range: 'B8:B10', typed: { B8: '100', B9: '110', B10: '121' } },
  // ---------------------------------------------------------------- back and forth
  'Ctrl+Z takes back the last entry': { from: 'B2', keys: '5 Enter 6 Enter Ctrl+Z', at: 'B4', typed: { B2: '5', B3: '60' } },
  'Ctrl+Y brings it back': { from: 'B2', keys: '5 Enter Ctrl+Z Ctrl+Y', at: 'B3', typed: { B2: '5' } },
};

describe('key by key', () => {
  it('there are at least 60 of them', () => expect(Object.keys(cases).length).toBeGreaterThanOrEqual(60));
  it.each(Object.entries(cases))('%s', (_, c) => {
    const s = play(stateOf(c.cells ?? MODEL, { start: c.from }), c.keys);
    expect(s.typing).toBeNull();
    expect([where(s), chosen(s)]).toEqual([c.at, c.range ?? c.at]);
    for (const [at, want] of Object.entries(c.typed ?? {})) expect([at, typed(s, at)]).toEqual([at, want]);
    for (const [at, want] of Object.entries(c.shows ?? {})) expect([at, shown(s, at)]).toEqual([at, want]);
  });
});
