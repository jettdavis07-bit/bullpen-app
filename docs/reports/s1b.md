# S1b report: writing models, files, the clipboard, reviewing and marking

The second half of the sheet engine. Everything is exported from `~/sheet/engine`.

| File | What it does |
|---|---|
| `write.ts` | `buildBook` turns a list of lines into a book. `blanked` takes answers out for a lab, `changed` puts a mistake in |
| `xlsx.ts` | `toXlsx(book)` gives the bytes of a real `.xlsx` file, `fileName(title)` a safe name for it |
| `copy.ts` | `copyText` and `copyHtml` for the clipboard, `pasteText` for what comes back |
| `review.ts` | `review(book)` lists what an associate would circle, most serious first |
| `grade.ts` | `mark(book, key, checks)`, `score(marks)` and `flex(book, key)` |

## A model from start to finish

```ts
import { blanked, buildBook, cell, row, section, sheet } from '~/sheet/engine';

export const LOAN = buildBook({
  years: { past: [2026], ahead: [2027, 2028, 2029] },
  sheets: [
    sheet('Inputs', [
      cell('tax', 'Tax rate', 0.25, { style: 'percent', name: 'tax_rate' }),
      cell('rate', 'Interest rate on the loan', 0.08, 'percent'),
      row('growth', 'Revenue growth', [0.08, 0.07, 0.06], 'percent'),
      row('margin', 'EBITDA margin', [0.2, 0.205, 0.21], 'percent'),
    ]),
    sheet('Model', [
      section('Cash flow'),
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [500] }),
      row('ebitda', 'EBITDA', '=revenue*margin'),
      row('da', 'Depreciation and amortization', [14, 15, 16]),
      row('interest', 'Interest, on the opening balance', '=prev(loan)*rate'),
      row('taxes', 'Taxes', '=MAX(0,ebitda-da-interest)*tax'),
      row('capex', 'Capital spending', [20, 21, 22], { note: 'About 4% of revenue.' }),
      row('free', 'Cash left to repay the loan', '=ebitda-interest-taxes-capex', 'total'),
      section('The loan'),
      row('open', 'At the start of the year', '=prev(loan)', { only: 'ahead' }),
      row('repaid', 'Repaid', '=-MAX(0,MIN(open,free))', { indent: 1 }),
      row('loan', 'At the end of the year', '=SUM(open:repaid)', { past: [200], style: 'total' }),
      row('leverage', 'Debt / EBITDA', '=loan/ebitda', 'multiple'),
      row('check', 'Repaid so far and still owed, less the first loan (should be zero)', '=loan-SUM(sofar(repaid))-at(loan, 2026)', 'check'),
      section('Answers'),
      cell('left', 'Still owed at the end', '=last(loan)', 'total'),
      cell('paid', 'Share of the loan repaid', '=1-left/at(loan, 2026)', 'percent'),
    ], { title: 'Harbor Bakeries: paying down a loan' }),
  ],
});

// The same model with two rows and one cell for the student to fill in. Everything else is locked.
export const LAB = blanked(LOAN, ['taxes', 'free', ['loan', 2028]], { lock: true });
```

In 2028 that gives, among others, `=D6*(1+Inputs!E7)` for revenue, `=D17*Inputs!$C$6` for interest and `=E17-SUM($D16:E16)-$C17` for the check. The loan ends at 11.4, with 94.3% repaid.

```ts
const key = new Book(LOAN.data), student = new Book(LAB.data);         // the student types into the second one
const marks = mark(student, key, LAB.blanks.map((at) => ({ at })));    // a verdict and a sentence for each blank
const { earned, worth } = score(marks);
const works = flex(student, key);                                      // does it still work when the inputs move?
const circled = review(student);                                       // once everything is filled in
const file = new Blob([await toXlsx(student)]);                        // offer it under fileName('Harbor Bakeries')
```

`test/sheet/engine/models/` has longer examples: a three-statement forecast with a revolver, a DCF, and a buyout with a cash sweep. `others.ts` there has four short ones: comparable companies, a loan by month, quarters that feed a year, and a merger.

## Writing one

- Everything has a key. A formula uses keys, and the comment at the top of `write.ts` lists the words that go with them: `prev`, `next`, `first`, `last`, `at`, `ahead`, `past`, `all`, `sofar`, `a:b` and `year`.
- A list has one number for each year ahead. Numbers for the years before go in `past`. With no `past`, a formula goes into the earlier years wherever everything it reads is there.
- The last argument of a line is its style: `percent`, `multiple`, `price`, `shares`, `days`, `factor`, `date`, `whole`, `switch` or `text`, with `total` or `check` in front when it needs a rule above it or has to be zero. Plain numbers are $m.
- Use `switch` for a 1 or 0 and for the number of a scenario. Plain and whole numbers show a zero as a dash.
- Round a check, as in `=ROUND(assets-claims,6)`. Without it a speck of rounding can show as (0.000).
- Leave colors and dollar signs out. The writer adds both.
- A model with a loop, such as interest on average debt, needs `iterate: true` on the book and a switch that turns the loop off. As in Excel, an error that gets into a loop stays there after its cause is gone, and the switch is what clears it. The reviewer says so when it happens.
- A mistake stops the build with a sentence that names the line, such as `"x" in 2026A on the sheet "Model" points at "slaes", and nothing has that key. Did you mean "sales"?`
- Find cells with `LOAN.at('loan', 2028)` and never by address, so that a line can move.
- Put `review(new Book(model.data))` in the test of every model and expect an empty list.
- `table` and `entry` make a block of records, such as comparable companies. `sensitivity` makes a real data table, and its inputs have to be on the same sheet, as in Excel.

## How it was checked

162 tests in five files, and one more that needs LibreOffice: `OUTSIDE=1 npx vitest run test/sheet/engine/xlsx.test.ts`. All 163 pass.

- **The three models against our own engines.** Every year and every main line agrees with `forecast`, `runDcf` and `runLbo`, on opening and on average balances, at year end and mid-year. So does every cell of both 25-answer tables. The four short models are checked against answers worked by hand.
- **The files against two other programs.** openpyxl read back 2,270 cells in six files, with the same formulas, values and number formats. LibreOffice then worked out 1,200 of them by itself, from copies with the saved answers taken out, and agreed on every one. The books with a loop, XLOOKUP, and the sensitivity tables of the long models are left out of that second part, because LibreOffice does those differently or not at all.
- **The reviewer.** Each kind of mistake was planted in the models and is found, with nothing else circled that does not follow from it. Ten clean models give nothing.
- **Marking.** Finished models get full marks. Planted mistakes get the verdict and the cause they should. Every sentence goes through the shared writing check.
- **Mistakes put into the code on purpose.** 19, one at a time, in a separate copy of the code. The tests noticed 18. The one they missed was an answer 5% off that still counted as right, and there is a test for it now.
- I looked at three of the files as pictures, drawn by LibreOffice.

## What I decided

- **A carried error keeps all its points.** `mark` works the student's formula out again with the finished model's numbers going in. When that gives the right answer the formula is right, and the sentence names the cell that caused the difference.
- **A right number that was typed gets half**, unless the check says `typed: true`.
- **An answer counts as right** within half of the last digit shown, and never further off than half a percent. A check can set its own `within`.
- **`flex` moves every typed amount by 2% to 6%, each by its own part.** Whole numbers up to 12 without a unit are left alone, because they are mostly switches and counts of years.
- **The reviewer keeps quiet when in doubt.** It leaves alone the unit numbers 4, 12, 52, 100, 360, 365 and 1,000 inside formulas, a formula of its own at the start of a row, and a total at the end of one.
- **A formula that cannot be pasted goes in as text**, so nothing a person copies is lost.
- **What Excel cannot read goes into the file as words.** That is a formula with a bracket missing, or one that points at a sheet that is not there. A single one of those makes Excel offer to repair the whole file.
- **In the file, a loop that does not settle is saved as 0**, because Excel has no such error to store. Locked cells are open in the file.

## What I am not sure about

- **No file has been opened in Excel itself.** There is none here. openpyxl and LibreOffice open them all. Somebody should open one with a sensitivity table and a note in it before this ships.
- LibreOffice does not show sensitivity tables properly. It opens our files with the answers blank, and when it works out a long model by itself it puts today's answer in every cell. The right answers are saved in the file, and they agree with `runDcf` and `runLbo`.
- Pasting the HTML table into Excel, Word and an email has not been tried either. The number formats go over in Excel's own `mso-number-format`.
- The size of a note's box in the file is a guess from the length of its words.

## Not done

These three are in files that are not mine, and small.

- `labelOf` leaves the year out for a row with a single number in it. In a lab where a row is still mostly empty, the reviewer then says "Cash left to repay the loan" without its year. The place is there, so it is still clear. The marks use the finished model's names and are not affected.
- `labelOf` also takes text that reads as a number, such as "150" typed with an apostrophe, for the heading of its column.
- `formatTrouble` lets a number format such as `[Weird]0` through. As far as I know Excel refuses it, and it would then ask to repair the file.
