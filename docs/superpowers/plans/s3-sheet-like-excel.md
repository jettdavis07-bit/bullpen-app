# S3: the spreadsheet, closer to Excel. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. This file is both the spec and the plan.

**Goal:** Close three gaps in the practice spreadsheet that `docs/reports/s1.md`, `s1b.md` and `s2.md` name: number formats Excel refuses, formulas that do not take over a number format, and no menu on the right mouse button.

**Architecture:** Tasks 1 and 2 are in the engine (`src/sheet/engine`, no DOM). Task 3 is on the screen (`src/sheet/ui`). Each stands alone.

**Tech stack:** TypeScript strict, Preact, vitest, happy-dom.

## Global Constraints

- Read `AGENTS.md` and `docs/handbook.md` first. Their rules bind every task: no new packages, no `any`, no `@ts-ignore`, no network, comments say why.
- Change only files in `src/sheet/`, `test/sheet/` and the report file a task names. Shared files such as `src/ui/*` stay as they are.
- Everything a person reads is plain, full sentences, US spelling, with no em dash, no arrow and no emoji.
- Do not change the props of `Sheet`, `SheetControl` or any `CommandId`.
- Existing tests stay as they are. If one fails because of the change, work out whether the test or the change is wrong and say so in the report; do not weaken it.
- Run while working: `npx vitest run test/sheet`. Before committing: `npm run check` and `npx vitest run test/sheet test/keys test/models test/content/models`.
- Commit on the current branch `work/S3`. Do not push. Never put a person's name or email in code, tests or commit messages.

### Task 1: Number formats that Excel refuses

**Files:** modify `src/sheet/engine/format.ts`; test `test/sheet/engine/format.test.ts`.

**Interface:** `formatTrouble(code: string): string | null` keeps its signature.

Today `readSection` swallows any `[...]` it does not know, so `[Weird]0` counts as fine and Excel would offer to repair the exported file.

Accept, in any mix of capitals:
- Colors: `[Black] [Blue] [Cyan] [Green] [Magenta] [Red] [White] [Yellow]`, and `[Color1]` to `[Color56]`, also with one space as in `[Color 3]`. Colors that `INKS` has no ink for keep showing without a color.
- Tests: `[<n] [<=n] [>n] [>=n] [=n] [<>n]`, where n is one number, possibly negative or with decimals.
- Time that counts on: `[h] [hh] [m] [mm] [s] [ss]`, any number of the same letter.
- Currency and locale: `[$...]`, as today.
- `[DBNum1]` to `[DBNum4]`.

Anything else in square brackets is trouble, `[]`, `[Color0]`, `[Color57]`, `[=<5]` and `[>1.2.3]` included. The sentence, with the bracket as it was typed:

`Excel does not know [Weird]. Square brackets in a number format hold a color such as [Red], a test such as [>=1000], or hours that run past 24 as in [h]:mm.`

A bracket inside quotes or after a backslash is text and stays fine. A saved book with such a format still opens and still shows its numbers. A bracket that is never closed keeps its present sentence.

- [ ] Write failing tests: every accepted form gives `null`; every refused form gives the sentence; `"[Weird]"0` and `\[0` give `null`; `show(5, '[Weird]0').text` is still `5`; every `num` that the app itself ships (`FORMATS` and `QUICK` in `src/sheet/ui/formats.ts`) gives `null`.
- [ ] Run them, see them fail for the right reason, implement, see them pass.
- [ ] Commit: `Number formats: say so when Excel would not know what is in the square brackets`

### Task 2: A formula takes over the number format of what it adds

**Files:** create `src/sheet/engine/borrow.ts`; modify `src/sheet/engine/editor.ts` (only `Editor.type` and what it needs); test `test/sheet/engine/borrow.test.ts`.

**Interface:** `borrow.ts` exports one function that gets a formula's tree and a way to look at cells and names, and gives back a number format (`string`) or `undefined`. Its exact parameters are yours to choose.

When a formula is typed into a cell that has no number format, Excel gives it the format of the cells it reads. Microsoft does not publish the full rule, so we do it only where the answer is plain, and leave the cell alone everywhere else.

The rule, for a formula made only of these: cell and range references (also on other sheets), names that stand for them, brackets, unary plus and minus, `+`, `-`, typed numbers, and the functions `SUM`, `AVERAGE`, `MIN`, `MAX`, `MEDIAN`:
- Look at every cell read that holds a number, typed or worked out, and has a number format. Cells that are empty, hold text, or have no number format do not count.
- If all of those have the same number format, the new cell gets it. If there are none, or they differ, the cell stays without one.
- `@` (text) is never taken over. A date or time format (`isDate` in `typed.ts`) is taken over only when the formula is a single cell reference, possibly in brackets or with a plus in front, because the difference between two dates is a number of days.
- Any other operator, function, constant kind or shape (`*`, `/`, `^`, `&`, comparisons, `%`, `IF`, unions, joins, arrays): nothing is taken over.
- Only the number format. Never bold, ink, fill or lines. Ink stays the student's job.
- Only when typing (`Editor.type`), which is also what Alt+= and Ctrl+Enter end in. `set`, loading a book, pasting and filling stay as they are. A cell that already has a number format keeps it.
- Typing the formula and getting the format is one step: one undo takes back both.
- A large range such as `=SUM(B:B)` must go through the cells that exist and not through a million rows. A formula that reads its own cell must not cause trouble.

- [ ] Write failing tests, through `Book` and typing as `test/sheet/engine/book.test.ts` does it: a direct reference to `$#,##0` takes it; `=SUM(B2:B4)` over cells that share `#,##0.0` takes it; `=B2-B3` with the same percent format takes it; mixed formats take nothing; formatted and unformatted cells together take the format; `=B2*C2`, `=B2/C2`, `=IF(...)` take nothing; a single date reference takes the date, `=B2-B1` over dates and `=B1+30` take nothing; `@` is never taken; an existing format stays; a name and another sheet work; bold and ink are not taken; `=SUM(B:B)` works; `=SUM(A1:A3)` typed into A3 does no harm; one undo restores value and look; `set` takes nothing.
- [ ] Run them, see them fail for the right reason, implement, see them pass.
- [ ] Commit: `A formula takes over the number format of the cells it adds, as in Excel`

### Task 3: The menu on the right mouse button

**Files:** create `src/sheet/ui/CellMenu.tsx`; modify `src/sheet/ui/GridView.tsx`, `src/sheet/ui/Sheet.tsx`, `src/sheet/ui/grid.css` as needed; test `test/sheet/ui/screen.test.tsx`.

**Reads:** `Popover` (`~/ui/Popover`, `role="menu"`, placed against its parent element), `command(id)` and `CommandId` (`commands.ts`), `keysShown(id, mac)` (`says.ts`), `give` in `Sheet.tsx`, `SheetState.press`, `pressHead`, `block`, `range`. `Tools.tsx` shows how a menu item gets its name and its key. Use the class names of `Menu` in `src/ui/controls.tsx` (`menu-item`, `small` for the key), so it looks the same.

Behavior:
- A right click on a cell outside the selection selects that cell first. Inside the selection, the selection stays. On a column letter or a row number outside a selected run of columns or rows, it selects that column or row first.
- Then a menu opens at the pointer, named `What to do with the cells` for screen readers. Every item shows its command's own name and, beside it, its key.
  - Cells: `copy cut paste paste-special insert-row insert-column delete-row delete-column clear note format-cells`
  - Whole columns: `copy cut paste paste-special insert-column delete-column clear format-cells column-width fit-column`
  - Whole rows: `copy cut paste paste-special insert-row delete-row clear format-cells`
  - Everything selected (span `all`): `copy paste clear format-cells`
  - A sheet that is `still`: `copy steps trace-sources trace-readers`, whatever is selected.
- Choosing an item closes the menu and runs the command through `give`, so `onCommand` hears it with `by: 'menu'`.
- Escape, a press elsewhere and scrolling close it (Popover does this). After Escape the grid has the focus again, so arrow keys move the cell.
- While something is being typed, the browser's own menu opens as before and nothing is selected or put down.
- A long press of a finger does not open it: a phone has the More menu.
- The keyboard: Shift+F10 and the menu key make the browser send a `contextmenu` event to the focused text box in `.sh-editor`. When nothing is being typed, the menu then opens at the active cell and the selection stays.
- The keyboard trainer (`src/keys`) puts a shield over the grid that blocks the mouse on purpose. A right click there must not open the menu. Check how the shield works, and cover it with a test in `test/sheet` or by looking.
- Right clicks on parts of the page outside the grid are left to the browser.

- [ ] Write failing tests in `screen.test.tsx` for: selecting outside and inside a selection; the item lists for cells, columns, rows and `still`; choosing `Empty the cells` empties them and `onCommand` gets `clear` with `menu`; Escape gives the focus back to the grid; typing leaves the event alone (`defaultPrevented` is false); touch opens nothing; the keyboard event opens it without moving the selection.
- [ ] Run them, see them fail for the right reason, implement, see them pass.
- [ ] Look at it: build into `.tmp/s3/dist` as `docs/handbook.md` ("Sharing one folder") says, open a model's sheet with Playwright, right click a cell near the bottom right corner and one in the middle, in light and dark at 1280 by 800, and look at the pictures. The menu must be inside the window and readable. Close the browser and server.
- [ ] Commit: `Spreadsheet: a menu on the right mouse button`

## Closing checks

- `npm run check` passes. Expected: no output from tsc.
- `npx vitest run` passes. Expected: 0 failed.
