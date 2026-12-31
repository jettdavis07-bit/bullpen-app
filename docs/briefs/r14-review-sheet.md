# R14: check the spreadsheet against Excel

**Yours:** `docs/reviews/R14-<your model>.md`, `test/sheet/review/r14-<your model>.test.ts`, and `scripts/excel/` if you write a script that drives Excel. Do not change the engine: Claude fixes what you find.

Students build 43 models in a spreadsheet of our own, with Excel's formulas and Excel's keys, and can download each one as an Excel file. Somebody who learns a wrong key or a wrong formula here takes it into an interview.

What has been done: 1,160 formulas against LibreOffice, Microsoft's help pages and published answers from Excel, and every model against LibreOffice (`python3 -I test/sheet/engine/outside.py <folder>`). `docs/reports/s1.md` and `s1b.md` say how. **What nobody has done is open a file in Excel**, because there is none where Claude works.

## 1. The files, in Excel itself

Only if Excel is installed on the computer you work on, and the person whose computer it is lets you use it. Do not open or change any workbook that is not yours, and close only the Excel you started.

1. `node scripts/workbooks.mjs .tmp/workbooks --seeds 3` writes 130 workbooks. Beside each `.xlsx` is a `.json` with the value, the formula and the number format that Bullpen has in every cell. `.tmp` stays out of git.
2. Open the first few by hand. Does Excel offer to repair a file, or show a warning? That alone is a finding.
3. Then all of them with a script. Open each one read-only, make Excel work out every formula again from nothing (`CalculateFullRebuild`), and compare each cell with the `.json`: a relative difference of 1e-9 is fine, and so is 1e-6 where the value is near zero. `loop: true` marks workbooks whose circular references settle by going round, where 1e-4 is fine. Cells with `skip: true` belong to a sensitivity table. Compare those too: LibreOffice cannot work them out, so you are the first to check them.
4. `formulas.xlsx` holds the 1,160 formulas, one to a row in column Z. Where Excel and Bullpen differ, Excel is right.
5. Look at five models as a person would: the colors, the number formats, the notes, the grouped rows, the frozen panes, the width of the columns, and a page as it would print.

## 2. What the functions do at the edges

On any computer. Take the functions from `src/sheet/engine/functions/`, and from Microsoft's help pages write down what each one does with an empty cell, a number typed as text, TRUE, a negative number, a date before March 1900, an error inside a range, one value where it wants a range, and a range where it wants one value. Then try them:

```ts
import { Book, ref } from '~/sheet/engine';
new Book({ v: 1, sheets: [{ name: 'S', cells: { A1: ['3'], B1: ['=SUM(A1,TRUE)'] } }] }).value(ref('B1', 'S'));
```

Look hardest at what a banker uses every day: IRR, XIRR, NPV, XNPV, PMT, IPMT, INDEX with MATCH, XLOOKUP, SUMIFS, SUMPRODUCT, CHOOSE, OFFSET, EOMONTH, YEARFRAC, ROUND, IFERROR and sensitivity tables.

## 3. The keys

`src/keys/` trains Excel without the mouse. Check every key it names against Microsoft's list of shortcuts for Windows, and the ribbon keys (Alt, H, …) against Excel itself if you have it.

## Write

As in `r10-review-engines.md`: most serious first, with the formula or the file and the cell, what Bullpen gives, what Excel gives, how you know, and how sure you are. A test that fails because of a real mistake goes in as `it.fails`. Then the list of what you compared and how many cases each.
