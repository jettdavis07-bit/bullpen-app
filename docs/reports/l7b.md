# L7b report: the five lessons on life at the desk

All five `desk` skills have a lesson. Each starts from one situation and a guess, has something to move with a goal, one job that a person at a desk really does (put work in order, cut an email down, find the cell that is wrong, decide who may see what), and ends with saying the interview answer out loud. The follow-ups after that answer are questions from the same skill.

| Lesson | What the person finds out by doing it |
|---|---|
| `desk.role` | Four people want something by morning and it does not all fit. Said at seven, all three missing pages still get done. Said at ten, none of them. The work is the same, and what runs out is the time in which somebody else can help. |
| `desk.docs` | The state alone leaves ten companies, and a rough size alone leaves 48. Both together leave two. Two harmless clues are nearly a name. |
| `desk.excel` | One empty cell cuts a total of $100,000 down to $65,000, and the row where you stopped is what shows it. One formula with two dollar signs fits all sixteen cells of a table. |
| `desk.format` | The same thirty rows take Dana fifty minutes to check or five. The only difference is whether a row is one formula. |
| `desk.email` | Of a hundred words to a stranger, 56 do something. Even at a hopeful guess, it takes eleven people to be fairly sure of one answer. |

The lessons are in `src/content/lessons/desk/`. They use nothing but `~/learn/kit` and `many` from `~/drills/kit`, so no `_kit.ts` was needed.

## How it was checked

- The check for all lessons passes on the five, and passed once more in a copy with every question drawn 500 times.
- `test/learn/lessons-desk.test.ts` (23 tests) holds the numbers worked out by hand and compares them with what the dials show. It goes through every setting of every dial and holds the sentences against the numbers there. It draws each question with fresh numbers 40 times and works the answer out again from what the page says.
- The two plays in `desk.excel` are compared with the app’s own spreadsheet: the real `F4`, a real copy over sixteen cells for all sixteen settings, `Ctrl+Down` and `Alt+=` on a column with a gap.
- A test lists every key that the lessons name. A new key makes it fail until somebody has looked the key up and added it.
- Twenty-eight mistakes were put into a copy one at a time: a wrong hour, two swapped colors, a line that gives the company away, one dollar sign too few. The tests noticed all of them.
- Each lesson was read as plain words with two sets of numbers, and looked at step by step on a phone (light) and a laptop (dark).

## What I decided

- **Invented numbers are called guesses on the page:** 240 makers of boat trailers, one in five who answer an email, one in ten who answer a reminder, ten seconds to read a formula.
- **`desk.docs`** puts the company’s name in the book, after the NDA, and says that a big customer’s real name often comes later. The competitor is the owner’s decision, as in question `desk.docs-06`.
- **`desk.email`** uses the same student, the same Ms. Reyes and the same sale as question `desk.email-01`, in slightly fewer words. The sentence “I have followed your career for years” goes because it is not true, and the last question asks for an email with only true things in it.
- **`desk.excel`** names six keys and says that they are for Windows. It names the page “The keyboard” in words, because a lesson’s text can only link to the glossary.
- **`desk.format`** says that the number on a dial is blue because the reader may change it. That is how the app colors dials now. If that color changes, the last step of the color question has to change too.

## Sources

- Keys: [Microsoft’s list](https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel) has all of them except `Ctrl+R` for filling to the right, which is on [this page](https://support.microsoft.com/en-us/excel/fill-a-formula-down-into-adjacent-cells). What copies turn into: [Microsoft on references](https://support.microsoft.com/en-us/office/switch-between-relative-absolute-and-mixed-references-dfec08cd-ae65-4f56-839e-5f0d8d0baca9). The order in which `F4` goes around is not there. It is on [this page](https://officetooltips.com/excel/tips/shortcut_key_to_switch_between_relative__absolute_and_mixed_references).
- One formula for a row, the same columns on every sheet, no typed numbers in formulas: [Operis](https://www.operis.com/no-7-of-10-rules-of-financial-modelling-left-to-right-consistency/) and [the FAST standard](https://www.stl-training.co.uk/download/forum/40296_FAST-Standard-02c-July-2019.pdf), rules 1.01-02, 3.02-01 and 3.04-01.
- Teaser, NDA, book, management presentation, and what competitors see when: [Intralinks](https://www.intralinks.com/sites/default/files/file_attach/investment-banking-chapter-6.pdf), [IMAP](https://www.imap.com/en/insights/2026/CIM-vs-Teaser-What-Goes-In-Each-and-Why-It-Matters~cv), and [Papermark](https://www.papermark.com/confidential-information-memorandum/distribution) on customers who are named late.
- Four words a second: 238 words a minute, from a review of 190 studies ([British Psychological Society](https://www.bps.org.uk/research-digest/most-comprehensive-review-date-finds-average-persons-reading-speed-slower)).
- Work that an intern has to be paid for: [Department of Labor, Fact Sheet 71](https://www.dol.gov/agencies/whd/fact-sheets/71-flsa-internships). That a hint about a listed company can break the law is from `docs/reports/q6.md`.

## What I am unsure about

- “On a Mac some of the six are different” rests on the table in question `desk.excel-01`, whose Mac keys come from [Exceljet](https://exceljet.net/shortcuts) (`docs/reports/q6.md`). Like the writer of that report, I could not read the Mac part of Microsoft’s page.
- Whether Excel puts a small green mark next to a sum that stops at a gap depends on its settings. The lesson only says what gives the mistake away and does not claim that there is no warning.
- In `desk.format` a row that is not one formula has to be read in full. In real life Dana would also look at the page with the formulas showing, as the next step does, and be faster than ten seconds a cell.
- “Government contracts are public” is true for federal contracts (USAspending.gov). The lesson’s example is the Coast Guard, so it fits, and I did not check states and cities.

## What is not done

Every skill has its lesson. Some interview questions are left to the questions and drills: coverage and product groups and the grandmother question (`desk.role`), profiles, filings and the annual report (`desk.docs-03` to `05`), and data tables (`desk.excel-05`).
