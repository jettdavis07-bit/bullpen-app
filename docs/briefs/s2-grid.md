# S2: the grid

**Yours:** `src/sheet/ui/*`, `test/sheet/ui/*`. Report: `docs/reports/s2.md`.

An interviewer hands somebody a laptop and says "build this". The engine in `src/sheet/engine` already does the arithmetic (`docs/reports/s1.md` and `s1b.md` say what it offers, and `index.ts` has the whole door). You make the screen: a grid that feels like Excel under the fingers of somebody who will use Excel all day in June. Labs, timed tests, the keyboard trainer and the deal simulator all put this one component on their page.

Read first: both reports, `src/ui/tokens.css`, `src/ui/controls.tsx`, `src/ui/Shell.tsx`, `src/ui/Popover.tsx`, `src/ui/dialogs.tsx`, `src/ui/Icon.tsx`.

## The door

```tsx
import { Sheet, type SheetControl } from '~/sheet/ui/Sheet';

export interface SheetProps {
  book: Book;
  /** For screen readers: "Paying down a loan". */
  label: string;
  /** Where the red pen has been. Drawn on the cell; the sentence shows when the cell is selected. */
  marks?: readonly { at: Ref; look: 'right' | 'wrong' | 'half' | 'circle'; say: string }[];
  /** Cells the task wants filled in: marked until something is in them. */
  wanted?: readonly Ref[];
  /** Can be looked at and selected, never changed. */
  still?: boolean;
  /** Told after every command, however it was given, so that a trainer can see what was done and how. */
  onCommand?(c: { id: CommandId; by: 'keys' | 'pointer' | 'menu'; range: Range }): void;
  onSelect?(r: Range): void;
  /** Put at the right end of the toolbar: a clock, a button. */
  tools?: ComponentChildren;
  /** Filled in by the grid, for code outside it. */
  control?: { current: SheetControl | null };
}
export interface SheetControl {
  select(r: Range | Ref): void;           // goes to the sheet, scrolls there, selects
  focus(): void;
  run(id: CommandId): void;
  /** Puts down what is being typed, as Enter would. False when it cannot be read. Call it before marking. */
  settle(): boolean;
}
```

It fills the box it is given, and works from 320 px wide up to a full laptop screen.

## How to build it

1. **`state.ts`: `SheetState`, no DOM.** Which sheet, the active cell, the anchor and the selection, the mode, what is being typed with its caret, what is on the clipboard, and what went wrong. Every rule about keys and modes lives here, so it can be tested without a browser. The modes are Excel's, because speed depends on them:
   - *ready*: keys move. Typing a character starts *enter* and replaces the cell.
   - *enter*: arrows put the text down and move, unless the text is a formula that is waiting for a reference (after an operator, a bracket or a comma), and then they *point*: a dashed box walks the grid and its address is written into the formula. Shift stretches it, Ctrl jumps, another operator fixes it.
   - *edit* (F2 or a double click): arrows move the caret. F2 again goes back to *enter*.
   - Enter goes down, Shift+Enter up, Tab right, Shift+Tab left; Enter after a run of Tabs goes back to the column where the run began. Ctrl+Enter fills the selection. Esc throws the typing away. A formula that cannot be read stays in the cell with the engine's sentence under it and, when there is one, a button that puts it right.
2. **`commands.ts`: every command as data.** `{ id, name, group, win, mac, run(state) }`, with `CommandId` made from the list. About 80 of them. The key handler, the menus, the list of shortcuts and the trainer all read this one list, so nothing is written down twice. Look the keys up at Microsoft's support pages, for Windows and for Mac.
   - Moving: arrows, Ctrl+arrows, Home, Ctrl+Home, Ctrl+End, PageUp and PageDown, Alt+PageUp and Alt+PageDown, F5 and Ctrl+G, Ctrl+[ and Ctrl+], next and previous sheet.
   - Selecting: Shift with all of these, Ctrl+Space, Shift+Space, Ctrl+A.
   - Typing: F2, F4, Alt+=, Ctrl+Enter, Ctrl+D, Ctrl+R, Ctrl+;, Delete, Ctrl+Z, Ctrl+Y.
   - Copying: Ctrl+C, X, V, and paste special with Ctrl+Alt+V, then a letter.
   - Looks: Ctrl+B, I, U, Ctrl+1, Ctrl+Shift+1 to 6 and the tilde, and blue, black and green ink.
   - Rows and columns: insert, delete, hide a group, Alt+Shift+Right and Left to group, fit a width.
   - Checking: Ctrl+` to show formulas, trace what feeds a cell and what it feeds.
   - The ribbon keys bankers know by heart, pressed one after another: Alt, H, O, I (fit the column); Alt, H, V, V (paste values); Alt, H, 9 and 0 (decimals); Alt, H, B, P or T (a line above); Alt, W, F, F (freeze); Alt, M, P and D (trace); Alt, A, W, T (sensitivity table); Alt, W, V, G (gridlines); Alt, E, S, V (the old paste special, still in every banker's fingers). Show the letters that can come next while someone is in the middle of one.
   - A web page never gets some keys, because the browser takes them (Ctrl+N, T, W, Ctrl+Tab, Ctrl+PageUp and PageDown). Find out which, in Chrome and Edge on Windows. Give each command a second way that does work here, keep the real Excel key as data (`win`), and say which one the browser takes (`taken: true`), so that the trainer can teach the real one honestly.
3. **`Sheet.tsx`** and small parts: the toolbar (few buttons: undo, redo, number format, decimals, bold, ink, more), the name box and formula bar, the grid, the sheet tabs, and one line at the bottom with the mode and the sum, average and count of the selection.
   - Draw from `book.view(range)`. Only what can be seen, plus a little around it. Headers and frozen panes stay put. Redraw what `book.on` says has changed. Typing in a 200-row model and holding an arrow key down have to feel instant.
   - While a formula is typed or edited, each reference gets its own color in the formula and a box of that color on the grid, as in Excel. Six colors that can be told apart in light and dark.
   - Suggestions for functions and names while typing (Tab takes one), and the function's arguments with the current one in bold.
   - Copied cells get the moving dashed line. Dragging the corner fills. Dragging the edge of a column header changes its width, and a double click there fits it.
   - A cell that shows ##### says so when it is selected, and offers to fit the column.
   - Red pen marks: a hand-drawn ring, tick or cross in the corner of the cell (see `src/ui/marks` or wherever the practice screens draw theirs; use the same drawing), with the sentence in Kalam next to the formula bar when the cell is selected.
4. **A phone.** Tap to select, tap again to edit, drag the two handles to stretch a selection. While editing, a strip of keys above the keyboard (`=` `+` `-` `*` `/` `(` `)` `,` `:` `$` and a tick to put it down), and a tap on another cell writes its address into the formula. Rows are tall enough for a finger. A lab with ten blanks has to be comfortable on a phone. Nobody will build a whole model on one, and that is fine.
5. **For everyone.** `role="grid"` with real row and column counts, one element with the focus, and a quiet live line that says "D7, EBITDA, 2027E, 108.0, formula" as the active cell moves. All of it works with the keyboard alone. Nothing is told by color only. With reduced motion the dashed line stands still.

Colors and type come from the tokens: blue ink for what was typed, black for what was worked out, green for another sheet. In dark mode the same inks have to be readable on the dark page.

Order of work: state and keys, drawing and selecting, typing with pointing, the formula bar with colors, marks and `wanted`, copy and paste, looks, the phone, and last the rarer commands. Someone else puts the screens for labs and tests around it straight after you, so the door has to be right and stay put.

## Must hold (tests)

- Key by key, on `SheetState` alone: at least 60 sequences written the way a person would do them ("type =, Up, *, 1.05, Enter") with the cell, the text and the selection they end in. Take the expected results from how Excel behaves, and say where you were unsure.
- Every command has a key that works in a browser or says why not, no two commands share one in the same mode, and every ribbon sequence can be told apart from the start of a longer one.
- Copying a block out and pasting the text back gives the same values. A cut moves the references.
- In a real browser (a script in `.tmp/s2/`): build a small three-line forecast from nothing with key presses only, then the same on a phone by tapping. No errors on the page, and you looked at the pictures in light and dark.
