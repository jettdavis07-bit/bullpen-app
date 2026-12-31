/**
 * Every command of the spreadsheet, with Excel's own keys for it on Windows and on a Mac. The key handler, the menus, the list of shortcuts and the trainer all
 * read this one list.
 *
 * Keys are written "Ctrl+Shift+Right". Commas mean one after another: "Alt, H, O, I". `win` and `mac` hold what Excel uses, the best known first.
 * A browser keeps some keys for itself. `taken` marks a command whose first Windows key never reaches a web page, and `takenMac` the same on a Mac.
 * `here` holds keys that work on this page and that Excel does not have, and `noKey` says why a command has none at all.
 *
 * Sources: Microsoft's page of Excel shortcuts for the Windows keys, Exceljet's table for the Mac ones, and Chromium's list of reserved commands for what Chrome
 * and Edge keep. docs/reports/s2.md has the links.
 */
import { QUICK } from './formats';
import type { Option, SheetState } from './state';

export type Group = 'Move' | 'Select' | 'Type' | 'Copy' | 'Look' | 'Rows and columns' | 'Check';
/** When a command's keys count: between entries, while typing, or both. */
export type When = 'ready' | 'typing' | 'always';
interface More { when?: When; taken?: true; takenMac?: true; here?: readonly string[]; noKey?: string; /** A longer way through one of Excel's windows, for people who learned it like that. */ longer?: string }
export interface CommandShape extends More { id: string; group: Group; name: string; win: readonly string[]; mac: readonly string[]; run(s: SheetState): void }

const make = <const I extends string>(id: I, group: Group, name: string, win: readonly string[], mac: readonly string[], run: (s: SheetState) => void, more: More = {}) => ({ id, group, name, win, mac, run, ...more });

const RIBBON = 'Excel has a button for this and no key of its own.';
const rowsOrColumns = (rows: Option, cols: Option): readonly Option[] => [rows, cols];
/** Whole rows are selected, whole columns are, or neither. */
const axisOf = (s: SheetState): 'rows' | 'cols' | null => (s.block.span === 'rows' || s.block.span === 'cols' ? s.block.span : null);

const PASTES: readonly Option[] = [
  { letter: 'A', name: 'Everything', id: 'paste', run: (s) => s.paste() },
  { letter: 'F', name: 'Formulas', id: 'paste-formulas', run: (s) => s.paste('formulas') },
  { letter: 'V', name: 'Values', id: 'paste-values', run: (s) => s.paste('values') },
  { letter: 'T', name: 'Formats', id: 'paste-formats', run: (s) => s.paste('formats') },
  { letter: 'E', name: 'Everything, with rows and columns swapped', id: 'paste-swapped', run: (s) => s.paste('transpose') },
];
const INKS: readonly Option[] = [
  { letter: 'B', name: 'Blue, for what was typed', id: 'ink-blue', run: (s) => s.style({ ink: 'blue' }, 'Blue') },
  { letter: 'K', name: 'Black, for formulas', id: 'ink-black', run: (s) => s.style({ ink: undefined }, 'Black') },
  { letter: 'G', name: 'Green, for other sheets', id: 'ink-green', run: (s) => s.style({ ink: 'green' }, 'Green') },
  { letter: 'R', name: 'Red', id: 'ink', run: (s) => s.style({ ink: 'red' }, 'Red') },
  { letter: 'Y', name: 'Gray', id: 'ink', run: (s) => s.style({ ink: 'grey' }, 'Gray') },
  { letter: 'W', name: 'White, on a dark fill', id: 'ink', run: (s) => s.style({ ink: 'white' }, 'White') },
];
const FILLS: readonly Option[] = [
  { letter: 'N', name: 'No fill', id: 'fill-color', run: (s) => s.style({ fill: undefined }, 'No fill') },
  { letter: 'Y', name: 'Yellow', id: 'fill-color', run: (s) => s.style({ fill: 'yellow' }, 'Yellow') },
  { letter: 'B', name: 'Light blue', id: 'fill-color', run: (s) => s.style({ fill: 'blue' }, 'Light blue') },
  { letter: 'E', name: 'Light gray', id: 'fill-color', run: (s) => s.style({ fill: 'grey' }, 'Light gray') },
  { letter: 'G', name: 'Light green', id: 'fill-color', run: (s) => s.style({ fill: 'green' }, 'Light green') },
  { letter: 'R', name: 'Light red', id: 'fill-color', run: (s) => s.style({ fill: 'red' }, 'Light red') },
  { letter: 'D', name: 'Dark blue', id: 'fill-color', run: (s) => s.style({ fill: 'navy' }, 'Dark blue') },
];

export const COMMANDS = [
  // ------------------------------------------------------------------------------------------------ moving
  make('up', 'Move', 'Up one cell', ['Up'], ['Up'], (s) => s.arrow('up'), { when: 'always' }),
  make('down', 'Move', 'Down one cell', ['Down'], ['Down'], (s) => s.arrow('down'), { when: 'always' }),
  make('left', 'Move', 'Left one cell', ['Left'], ['Left'], (s) => s.arrow('left'), { when: 'always' }),
  make('right', 'Move', 'Right one cell', ['Right'], ['Right'], (s) => s.arrow('right'), { when: 'always' }),
  make('edge-up', 'Move', 'Up to the edge of the numbers', ['Ctrl+Up'], ['Cmd+Up', 'Ctrl+Up'], (s) => s.arrow('up', { far: true }), { when: 'always' }),
  make('edge-down', 'Move', 'Down to the edge of the numbers', ['Ctrl+Down'], ['Cmd+Down', 'Ctrl+Down'], (s) => s.arrow('down', { far: true }), { when: 'always' }),
  make('edge-left', 'Move', 'Left to the edge of the numbers', ['Ctrl+Left'], ['Cmd+Left', 'Ctrl+Left'], (s) => s.arrow('left', { far: true }), { when: 'always' }),
  make('edge-right', 'Move', 'Right to the edge of the numbers', ['Ctrl+Right'], ['Cmd+Right', 'Ctrl+Right'], (s) => s.arrow('right', { far: true }), { when: 'always' }),
  make('row-start', 'Move', 'To the start of the row', ['Home'], ['Home'], (s) => s.rowStart(), { when: 'always' }),
  make('sheet-start', 'Move', 'To the first cell of the sheet', ['Ctrl+Home'], ['Ctrl+Home'], (s) => s.sheetStart(), { when: 'always' }),
  make('sheet-end', 'Move', 'To the last cell in use', ['Ctrl+End'], ['Ctrl+End'], (s) => s.sheetEnd(), { when: 'always' }),
  make('end-mode', 'Move', 'End mode: the next arrow jumps to the edge', ['End'], ['End'], (s) => s.toggleEnd()),
  make('page-down', 'Move', 'Down one screen', ['PageDown'], ['PageDown'], (s) => s.screen('down'), { when: 'always' }),
  make('page-up', 'Move', 'Up one screen', ['PageUp'], ['PageUp'], (s) => s.screen('up'), { when: 'always' }),
  make('page-right', 'Move', 'Right one screen', ['Alt+PageDown'], ['Option+PageDown'], (s) => s.screen('right'), { when: 'always' }),
  make('page-left', 'Move', 'Left one screen', ['Alt+PageUp'], ['Option+PageUp'], (s) => s.screen('left'), { when: 'always' }),
  make('enter', 'Move', 'Put it down and go down', ['Enter'], ['Enter'], (s) => (s.copied && !s.typing ? s.pasteOnce() : s.advance('down')), { when: 'always' }),
  make('enter-up', 'Move', 'Put it down and go up', ['Shift+Enter'], ['Shift+Enter'], (s) => s.advance('up'), { when: 'always' }),
  make('tab', 'Move', 'Put it down and go right', ['Tab'], ['Tab'], (s) => s.advance('right'), { when: 'always' }),
  make('tab-back', 'Move', 'Put it down and go left', ['Shift+Tab'], ['Shift+Tab'], (s) => s.advance('left'), { when: 'always' }),
  make('go-to', 'Move', 'Go to a cell by its address or name', ['F5', 'Ctrl+G'], ['F5', 'Ctrl+G'], (s) => s.open('go-to')),
  make('go-to-sources', 'Move', 'Go to the cells this formula reads', ['Ctrl+['], ['Ctrl+['], (s) => s.follow('from')),
  make('go-to-readers', 'Move', 'Go to the formulas that read this cell', ['Ctrl+]'], ['Ctrl+]'], (s) => s.follow('to')),
  make('next-sheet', 'Move', 'Next sheet', ['Ctrl+PageDown'], ['Option+Right', 'Ctrl+PageDown'], (s) => s.nextSheet(1), { when: 'always', taken: true, here: ['Ctrl+Alt+PageDown'] }),
  make('previous-sheet', 'Move', 'Previous sheet', ['Ctrl+PageUp'], ['Option+Left', 'Ctrl+PageUp'], (s) => s.nextSheet(-1), { when: 'always', taken: true, here: ['Ctrl+Alt+PageUp'] }),
  make('show-active', 'Move', 'Scroll back to the active cell', ['Ctrl+Backspace'], ['Cmd+Backspace'], (s) => { s.shown++; s.tell(); }),

  // ------------------------------------------------------------------------------------------------ selecting
  make('select-up', 'Select', 'One row more, upward', ['Shift+Up'], ['Shift+Up'], (s) => s.arrow('up', { extend: true }), { when: 'always' }),
  make('select-down', 'Select', 'One row more, downward', ['Shift+Down'], ['Shift+Down'], (s) => s.arrow('down', { extend: true }), { when: 'always' }),
  make('select-left', 'Select', 'One column more, to the left', ['Shift+Left'], ['Shift+Left'], (s) => s.arrow('left', { extend: true }), { when: 'always' }),
  make('select-right', 'Select', 'One column more, to the right', ['Shift+Right'], ['Shift+Right'], (s) => s.arrow('right', { extend: true }), { when: 'always' }),
  make('select-edge-up', 'Select', 'Up to the edge of the numbers', ['Ctrl+Shift+Up'], ['Cmd+Shift+Up', 'Ctrl+Shift+Up'], (s) => s.arrow('up', { extend: true, far: true }), { when: 'always' }),
  make('select-edge-down', 'Select', 'Down to the edge of the numbers', ['Ctrl+Shift+Down'], ['Cmd+Shift+Down', 'Ctrl+Shift+Down'], (s) => s.arrow('down', { extend: true, far: true }), { when: 'always' }),
  make('select-edge-left', 'Select', 'Left to the edge of the numbers', ['Ctrl+Shift+Left'], ['Cmd+Shift+Left', 'Ctrl+Shift+Left'], (s) => s.arrow('left', { extend: true, far: true }), { when: 'always' }),
  make('select-edge-right', 'Select', 'Right to the edge of the numbers', ['Ctrl+Shift+Right'], ['Cmd+Shift+Right', 'Ctrl+Shift+Right'], (s) => s.arrow('right', { extend: true, far: true }), { when: 'always' }),
  make('select-row-start', 'Select', 'To the start of the row', ['Shift+Home'], ['Shift+Home'], (s) => s.rowStart(true), { when: 'always' }),
  make('select-sheet-start', 'Select', 'To the first cell of the sheet', ['Ctrl+Shift+Home'], ['Ctrl+Shift+Home'], (s) => s.sheetStart(true), { when: 'always' }),
  make('select-sheet-end', 'Select', 'To the last cell in use', ['Ctrl+Shift+End'], ['Ctrl+Shift+End'], (s) => s.sheetEnd(true), { when: 'always' }),
  make('select-page-down', 'Select', 'One screen more, downward', ['Shift+PageDown'], ['Shift+PageDown'], (s) => s.screen('down', true), { when: 'always' }),
  make('select-page-up', 'Select', 'One screen more, upward', ['Shift+PageUp'], ['Shift+PageUp'], (s) => s.screen('up', true), { when: 'always' }),
  make('select-column', 'Select', 'The whole column', ['Ctrl+Space'], ['Ctrl+Space'], (s) => s.whole('cols'), { when: 'always' }),
  make('select-row', 'Select', 'The whole row', ['Shift+Space'], ['Shift+Space'], (s) => s.whole('rows')),
  make('select-all', 'Select', 'The block of numbers, then everything', ['Ctrl+A', 'Ctrl+Shift+Space'], ['Cmd+A'], (s) => s.all()),
  make('select-block', 'Select', 'The block of numbers around the cell', ['Ctrl+Shift+8'], ['Ctrl+Shift+8', 'Cmd+Shift+8'], (s) => s.region()),

  // ------------------------------------------------------------------------------------------------ typing
  make('edit', 'Type', 'Change what is in the cell', ['F2'], ['Ctrl+U', 'F2'], (s) => s.editing(), { when: 'always' }),
  make('dollars', 'Type', 'Hold a reference still with dollar signs', ['F4'], ['Cmd+T', 'F4'], (s) => s.turn(), { when: 'typing', takenMac: true }),
  make('sum', 'Type', 'Add up the numbers above, or to the left', ['Alt+=', 'Alt, M, U, S'], ['Cmd+Shift+T', 'Option+='], (s) => s.sum(), { takenMac: true }),
  make('fill-selection', 'Type', 'Put it in every selected cell', ['Ctrl+Enter'], ['Ctrl+Enter'], (s) => s.fillSelection(), { when: 'typing' }),
  make('fill-down', 'Type', 'Copy down from the top row', ['Ctrl+D', 'Alt, H, F, I, D'], ['Cmd+D', 'Ctrl+D'], (s) => s.fill('down')),
  make('fill-right', 'Type', 'Copy right from the first column', ['Ctrl+R', 'Alt, H, F, I, R'], ['Cmd+R', 'Ctrl+R'], (s) => s.fill('right')),
  make('today', 'Type', "Type today's date", ['Ctrl+;'], ['Ctrl+;'], (s) => s.today(), { when: 'always' }),
  make('new-line', 'Type', 'Start a new line in the cell', ['Alt+Enter'], ['Ctrl+Option+Enter', 'Option+Enter'], (s) => s.textKey('\n'), { when: 'typing' }),
  make('cancel', 'Type', 'Throw away what is being typed', ['Esc'], ['Esc'], (s) => s.cancel(), { when: 'always' }),
  make('clear', 'Type', 'Empty the cells', ['Delete', 'Alt, H, E, C'], ['Delete'], (s) => s.clear()),
  make('undo', 'Type', 'Undo', ['Ctrl+Z'], ['Cmd+Z'], (s) => s.undo()),
  make('redo', 'Type', 'Redo', ['Ctrl+Y'], ['Cmd+Y', 'Cmd+Shift+Z'], (s) => s.redo()),
  make('repeat', 'Type', 'Do the last thing again', ['F4'], ['F4'], (s) => s.repeat()),
  make('note', 'Type', 'Write or change a note', ['Shift+F2'], ['Shift+F2'], (s) => s.open('note')),
  make('drag-fill', 'Type', 'Drag the corner to fill', [], [], () => {}, { noKey: 'This one is for the mouse. Ctrl+D and Ctrl+R do the same from the keyboard.' }),

  // ------------------------------------------------------------------------------------------------ copying
  make('copy', 'Copy', 'Copy', ['Ctrl+C'], ['Cmd+C'], (s) => { s.copy(); }),
  make('cut', 'Copy', 'Cut', ['Ctrl+X'], ['Cmd+X'], (s) => { s.copy(true); }),
  make('paste', 'Copy', 'Paste', ['Ctrl+V', 'Alt, H, V, P'], ['Cmd+V'], (s) => s.paste()),
  make('paste-special', 'Copy', 'Choose what to paste', ['Ctrl+Alt+V', 'Alt, E, S', 'Alt, H, V, S'], ['Cmd+Ctrl+V'], (s) => { if (s.copied && !s.copied.cut) s.offer('Paste what?', PASTES); else s.paste('values'); }),
  make('paste-values', 'Copy', 'Paste the numbers without their formulas', ['Alt, H, V, V', 'Ctrl+Shift+V'], ['Cmd+Shift+V'], (s) => s.paste('values'), { longer: 'Alt, E, S, V, Enter' }),
  make('paste-formulas', 'Copy', 'Paste the formulas without their looks', ['Alt, H, V, F'], [], (s) => s.paste('formulas'), { longer: 'Alt, E, S, F, Enter' }),
  make('paste-formats', 'Copy', 'Paste the looks alone', ['Alt, H, V, R'], [], (s) => s.paste('formats'), { longer: 'Alt, E, S, T, Enter' }),
  make('paste-swapped', 'Copy', 'Paste with rows and columns swapped', ['Alt, H, V, T'], [], (s) => s.paste('transpose'), { longer: 'Alt, E, S, E, Enter' }),

  // ------------------------------------------------------------------------------------------------ looks
  make('bold', 'Look', 'Bold', ['Ctrl+B', 'Ctrl+2', 'Alt, H, 1'], ['Cmd+B'], (s) => s.toggle('bold')),
  make('italic', 'Look', 'Italic', ['Ctrl+I', 'Ctrl+3', 'Alt, H, 2'], ['Cmd+I'], (s) => s.toggle('italic')),
  make('underline', 'Look', 'Underline', ['Ctrl+U', 'Ctrl+4'], ['Cmd+U'], (s) => s.toggle('underline')),
  make('format-cells', 'Look', 'Choose how the cells look', ['Ctrl+1'], ['Cmd+1'], (s) => s.open('format')),
  make('general', 'Look', 'No number format', ['Ctrl+Shift+`'], ['Ctrl+Shift+`'], (s) => s.style({ num: undefined }, 'General')),
  make('number', 'Look', 'Number with two decimals and commas', ['Ctrl+Shift+1'], ['Ctrl+Shift+1'], (s) => s.style({ num: QUICK.number }, 'Number')),
  make('time', 'Look', 'Time', ['Ctrl+Shift+2'], ['Ctrl+Shift+2'], (s) => s.style({ num: QUICK.time }, 'Time')),
  make('date', 'Look', 'Date', ['Ctrl+Shift+3'], ['Ctrl+Shift+3'], (s) => s.style({ num: QUICK.date }, 'Date')),
  make('currency', 'Look', 'Dollars and cents', ['Ctrl+Shift+4'], ['Ctrl+Shift+4'], (s) => s.style({ num: QUICK.currency }, 'Dollars')),
  make('percent', 'Look', 'Percent', ['Ctrl+Shift+5', 'Alt, H, P'], ['Ctrl+Shift+5'], (s) => s.style({ num: QUICK.percent }, 'Percent')),
  make('scientific', 'Look', 'Powers of ten', ['Ctrl+Shift+6'], ['Ctrl+Shift+6'], (s) => s.style({ num: QUICK.scientific }, 'Powers of ten')),
  make('comma', 'Look', 'Commas, with parentheses for negatives', ['Alt, H, K'], [], (s) => s.style({ num: QUICK.comma }, 'Commas')),
  make('more-decimals', 'Look', 'One decimal more', ['Alt, H, 0'], [], (s) => s.decimals(1)),
  make('fewer-decimals', 'Look', 'One decimal fewer', ['Alt, H, 9'], [], (s) => s.decimals(-1)),
  make('ink', 'Look', 'Choose the color of the numbers', ['Alt, H, F, C'], [], (s) => s.offer('Which color?', INKS)),
  make('ink-blue', 'Look', 'Blue, for what was typed', [], [], (s) => s.style({ ink: 'blue' }, 'Blue'), { noKey: 'Excel has no key for one color. Alt, H, F, C opens all of them.' }),
  make('ink-black', 'Look', 'Black, for formulas', [], [], (s) => s.style({ ink: undefined }, 'Black'), { noKey: 'Excel has no key for one color. Alt, H, F, C opens all of them.' }),
  make('ink-green', 'Look', 'Green, for other sheets', [], [], (s) => s.style({ ink: 'green' }, 'Green'), { noKey: 'Excel has no key for one color. Alt, H, F, C opens all of them.' }),
  make('fill-color', 'Look', 'Choose the color behind the numbers', ['Alt, H, H'], [], (s) => s.offer('Which color behind it?', FILLS)),
  make('line-above', 'Look', 'A line above', ['Alt, H, B, P'], ['Cmd+Option+Up'], (s) => s.line('top', 'thin')),
  make('line-below', 'Look', 'A line below', ['Alt, H, B, O'], ['Cmd+Option+Down'], (s) => s.line('bottom', 'thin')),
  make('double-below', 'Look', 'A double line below', ['Alt, H, B, B'], [], (s) => s.line('bottom', 'double')),
  make('total-lines', 'Look', 'A line above and a double line below', ['Alt, H, B, U'], [], (s) => s.totalLines()),
  make('all-lines', 'Look', 'Lines around every cell', ['Alt, H, B, A'], [], (s) => s.style({ box: true }, 'Lines')),
  make('no-lines', 'Look', 'No lines', ['Ctrl+Shift+-', 'Alt, H, B, N'], ['Cmd+Option+-'], (s) => s.style({ box: undefined, top: undefined, bottom: undefined }, 'No lines')),
  make('align-left', 'Look', 'To the left', ['Alt, H, A, L'], ['Cmd+L'], (s) => s.style({ align: 'left' }, 'To the left')),
  make('align-center', 'Look', 'In the middle', ['Alt, H, A, C'], ['Cmd+E'], (s) => s.style({ align: 'center' }, 'In the middle')),
  make('align-right', 'Look', 'To the right', ['Alt, H, A, R'], [], (s) => s.style({ align: 'right' }, 'To the right')),
  make('indent', 'Look', 'Further in', ['Alt, H, 6'], [], (s) => s.indent(1)),
  make('outdent', 'Look', 'Back out', ['Alt, H, 5'], [], (s) => s.indent(-1)),
  make('clear-looks', 'Look', 'Take the looks off and keep what is typed', ['Alt, H, E, F'], [], (s) => s.clear('looks')),
  make('clear-all', 'Look', 'Take everything off the cells', ['Alt, H, E, A'], [], (s) => s.clear('all')),

  // ------------------------------------------------------------------------------------------------ rows, columns and sheets
  make('insert', 'Rows and columns', 'Insert rows or columns', ['Ctrl+Shift+='], ['Cmd+Shift+=', 'Ctrl+I'], (s) => { const a = axisOf(s); if (a) s.insert(a); else s.offer('Insert what?', rowsOrColumns({ letter: 'R', name: 'A row above', id: 'insert-row', run: (x) => x.insert('rows') }, { letter: 'C', name: 'A column to the left', id: 'insert-column', run: (x) => x.insert('cols') })); }),
  make('delete', 'Rows and columns', 'Delete rows or columns', ['Ctrl+-'], ['Cmd+-', 'Ctrl+-'], (s) => { const a = axisOf(s); if (a) s.remove(a); else s.offer('Delete what?', rowsOrColumns({ letter: 'R', name: 'The whole row', id: 'delete-row', run: (x) => x.remove('rows') }, { letter: 'C', name: 'The whole column', id: 'delete-column', run: (x) => x.remove('cols') })); }),
  make('insert-row', 'Rows and columns', 'Insert a row above', ['Alt, H, I, R'], [], (s) => s.insert('rows')),
  make('insert-column', 'Rows and columns', 'Insert a column to the left', ['Alt, H, I, C'], [], (s) => s.insert('cols')),
  make('delete-row', 'Rows and columns', 'Delete the row', ['Alt, H, D, R'], [], (s) => s.remove('rows')),
  make('delete-column', 'Rows and columns', 'Delete the column', ['Alt, H, D, C'], [], (s) => s.remove('cols')),
  make('group', 'Rows and columns', 'Group rows or columns', ['Alt+Shift+Right', 'Alt, A, G, G'], ['Cmd+Shift+K'], (s) => { const a = axisOf(s); if (a) s.group(a, true); else s.offer('Group what?', rowsOrColumns({ letter: 'R', name: 'Rows', id: 'group', run: (x) => x.group('rows', true) }, { letter: 'C', name: 'Columns', id: 'group', run: (x) => x.group('cols', true) })); }),
  make('ungroup', 'Rows and columns', 'Take the group off', ['Alt+Shift+Left', 'Alt, A, U, U'], ['Cmd+Shift+J'], (s) => { const a = axisOf(s); if (a) s.group(a, false); else s.offer('Take which group off?', rowsOrColumns({ letter: 'R', name: 'Rows', id: 'ungroup', run: (x) => x.group('rows', false) }, { letter: 'C', name: 'Columns', id: 'ungroup', run: (x) => x.group('cols', false) })); }),
  make('hide-group', 'Rows and columns', 'Fold a group away', ['Alt, A, H'], [], (s) => s.fold(true)),
  make('show-group', 'Rows and columns', 'Open a group', ['Alt, A, J'], [], (s) => s.fold(false)),
  make('fit-column', 'Rows and columns', 'Fit the column to what is in it', ['Alt, H, O, I'], [], (s) => s.fit()),
  make('column-width', 'Rows and columns', 'Set the width of the column', ['Alt, H, O, W'], [], (s) => s.open('width')),
  make('freeze', 'Rows and columns', 'Keep what is above and to the left in place', ['Alt, W, F, F'], [], (s) => s.freezeAt('here')),
  make('freeze-top', 'Rows and columns', 'Keep the top row in place', ['Alt, W, F, R'], [], (s) => s.freezeAt('top')),
  make('freeze-left', 'Rows and columns', 'Keep the first column in place', ['Alt, W, F, C'], [], (s) => s.freezeAt('left')),
  make('gridlines', 'Rows and columns', 'Gridlines on and off', ['Alt, W, V, G'], [], (s) => s.toggleLines()),
  make('new-sheet', 'Rows and columns', 'New sheet', ['Shift+F11', 'Alt, H, I, S'], ['Shift+F11'], (s) => s.addSheet()),
  make('rename-sheet', 'Rows and columns', 'Rename the sheet', ['Alt, H, O, R'], [], (s) => s.open('rename')),
  make('delete-sheet', 'Rows and columns', 'Delete the sheet', ['Alt, H, D, S'], [], (s) => s.open('delete-sheet')),

  // ------------------------------------------------------------------------------------------------ checking
  make('formulas', 'Check', 'Show formulas in place of numbers', ['Ctrl+`', 'Alt, M, H'], ['Ctrl+`'], (s) => s.toggleFormulas()),
  make('trace-sources', 'Check', 'Arrows from what the formula reads', ['Alt, M, P'], [], (s) => s.trace('from')),
  make('trace-readers', 'Check', 'Arrows to what reads this cell', ['Alt, M, D'], [], (s) => s.trace('to')),
  make('untrace', 'Check', 'Take the arrows away', ['Alt, M, A, A'], [], (s) => s.untrace()),
  make('steps', 'Check', 'Work the formula out step by step', ['Alt, M, V'], [], (s) => s.open('steps')),
  make('table', 'Check', 'Make a sensitivity table', ['Alt, A, W, T'], [], (s) => s.open('table')),
  make('seek', 'Check', 'Goal seek: find the input that gives an answer', ['Alt, A, W, G'], [], (s) => s.open('seek')),
  make('recalculate', 'Check', 'Work everything out again', ['F9'], ['F9'], (s) => s.recalculate()),
  make('keys', 'Check', 'All the keys', [], [], (s) => s.open('keys'), { when: 'always', here: ['Ctrl+/'], noKey: RIBBON }),
];

export type CommandId = (typeof COMMANDS)[number]['id'];
export type Command = CommandShape & { id: CommandId };
export const commands: readonly Command[] = COMMANDS;
const byId = new Map<string, Command>(commands.map((c) => [c.id, c]));
export const command = (id: CommandId): Command => byId.get(id)!;

/** What Chrome and Edge never pass on to a page on Windows. Taken from the commands Chromium lists as reserved. */
export const BROWSER_KEEPS: readonly { keys: string; does: string }[] = [
  { keys: 'Ctrl+N', does: 'opens a new window' },
  { keys: 'Ctrl+Shift+N', does: 'opens a private window' },
  { keys: 'Ctrl+T', does: 'opens a new tab' },
  { keys: 'Ctrl+Shift+T', does: 'opens the last closed tab again' },
  { keys: 'Ctrl+W', does: 'closes the tab' },
  { keys: 'Ctrl+F4', does: 'closes the tab' },
  { keys: 'Ctrl+Shift+W', does: 'closes the window' },
  { keys: 'Alt+F4', does: 'closes the window' },
  { keys: 'Ctrl+Tab', does: 'goes to the next tab' },
  { keys: 'Ctrl+PageDown', does: 'goes to the next tab' },
  { keys: 'Ctrl+Shift+Tab', does: 'goes to the tab before' },
  { keys: 'Ctrl+PageUp', does: 'goes to the tab before' },
];

/** Gives a command, however it was asked for, and tells whoever is listening. */
export function run(s: SheetState, id: CommandId, by: 'keys' | 'pointer' | 'menu' = 'menu'): void {
  command(id).run(s);
  s.told(id, by);
}
