# R14 spreadsheet review

Reviewed the build at `50b492a`. Desktop Excel was unavailable on this computer.

## Update after the review

The follow-up to `5211526` corrects the two invalid dates below. All 36 formula checks and 29 Windows shortcut checks now pass as ordinary assertions. The export check was repeated with the same counts. The observations below record the earlier build.

## Original findings

Two functions report the wrong error for an invalid date. In sheet S, put -100 in A1, 110 in A2, 42000 in D1 and the text "bad date" in D2. In Z1, try each formula separately.

| Formula | Bullpen | Microsoft documents |
|---|---|---|
| `=XNPV(0.1,A1:A2,D1:D2)` | `#NUM!` | `#VALUE!` |
| `=XIRR(A1:A2,D1:D2)` | `#NUM!` | `#VALUE!` |

The shared `dated` helper in `src/sheet/engine/functions/finance.ts` filters dates through `numbersIn`. A bad date disappears and the remaining list looks too short. This misdirects someone trying to fix the data. Genuinely different list lengths and dates earlier than the first date should still give `#NUM!`. The two expected failures in `test/sheet/review/r14-codex.test.ts` reproduce the problem. After correcting it, change both cases to ordinary assertions. Confidence is high against the documented behavior. No Excel desktop run has confirmed it.

## What passed

- Exported all 43 models with three seeds each, plus the reference formula book. All 130 files passed ZIP integrity and XML parsing. Openpyxl 3.1.5 read 163 sheets in both formula and cached-value modes. All 22,648 saved values agreed with their companion records. The records contained 9,680 formulas and 441 sensitivity-table cells. No ordinary formula was missing. Numeric tolerance was 1e-9 relative or 1e-6 absolute, with 1e-4 relative for circular models.
- Of 36 direct formula comparisons, 34 passed and two exposed the date error. They cover return, discounting, payment, lookup, conditional total, product, offset, rounding, error and date behavior. The table below adds 1,560 observations across 195 functions that take arguments. It records what the engine did. Some calls are deliberately ill-typed. These observations do not independently establish Excel parity.
- The keyboard inventory has 126 commands and 142 Windows bindings, including 56 ribbon sequences. Five commands have no direct Windows key listed. The test pins 29 common Windows bindings. The existing command and trainer tests check the routing of sequences. Microsoft’s list covers common shortcuts. It does not settle every ribbon letter, language or version.
- The focused run across the engine review, commands and trainer yielded 259 passes and the two expected failures. The type check passed.

## What still needs desktop Excel

Open the generated books read-only in a new instance and check for repairs. Recalculate from scratch with CalculateFullRebuild and compare every value, including the data tables. Inspect five models for print layout, frozen panes, grouping, number formats, notes and column widths. Try the ribbon sequences on a Windows keyboard. No desktop verification or change to the calculation engine is claimed here.

## Sources

- [Microsoft XNPV](https://support.microsoft.com/en-us/excel/functions/xnpv-function) and [XIRR](https://support.microsoft.com/en-us/excel/functions/xirr-function)
- [Microsoft Windows shortcuts](https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel)
- [NPV](https://support.microsoft.com/en-us/excel/functions/npv-function), [PMT](https://support.microsoft.com/en-us/excel/functions/pmt-function), [IPMT](https://support.microsoft.com/en-us/excel/functions/ipmt-function) and [IRR](https://support.microsoft.com/en-us/excel/functions/irr-function)
- [XLOOKUP](https://support.microsoft.com/en-us/excel/functions/xlookup-function), [SUMPRODUCT](https://support.microsoft.com/en-us/excel/functions/sumproduct-function), [SUMIFS](https://support.microsoft.com/en-us/excel/functions/sumifs-function) and [IFERROR](https://support.microsoft.com/en-us/excel/functions/iferror-function)
- [EOMONTH](https://support.microsoft.com/en-us/excel/functions/eomonth-function), [YEARFRAC](https://support.microsoft.com/en-us/excel/functions/yearfrac-function) and [ROUND](https://support.microsoft.com/en-us/excel/functions/round-function)

## Engine observations

The first argument changes by column. Remaining required arguments are 1. The date is serial 59. The error range contains a division by zero and 1. The numeric range contains 1 and 2. A formula error in this table can be the correct outcome.

| Function | Empty | Text 3 | TRUE | -1 | Date | Error range | Scalar 1 | Range |
|---|---|---|---|---|---|---|---|---|
| ABS | 0 | 3 | 1 | 1 | 59 | #DIV/0! | 1 | 1 |
| ADDRESS | #VALUE! | $A$3 | $A$1 | #VALUE! | $A$59 | #DIV/0! | $A$1 | $A$1 |
| AGGREGATE | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #DIV/0! | #VALUE! | #VALUE! |
| AND | #VALUE! | #VALUE! | True | True | True | #DIV/0! | True | True |
| AVERAGE | #DIV/0! | #DIV/0! | #DIV/0! | -1 | 59 | #DIV/0! | 1 | 1.5 |
| AVERAGEIF | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | 1 | #VALUE! | 1 |
| AVERAGEIFS | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! |
| CEILING | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| CEILING.MATH | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| CHAR | #VALUE! |  |  | #VALUE! | ; | #DIV/0! |  |  |
| CHOOSE | #VALUE! | #VALUE! | 1 | #VALUE! | #VALUE! | #DIV/0! | 1 | 1 |
| CLEAN |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 1 |
| CODE | #VALUE! | 51 | 84 | 45 | 53 | #DIV/0! | 49 | 49 |
| COLUMN | 1 | 1 | 1 | 1 | 1 | 1 | #VALUE! | 1 |
| COLUMNS | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| COMBIN | #NUM! | 3 | 1 | #NUM! | 59 | #DIV/0! | 1 | 1 |
| CONCAT |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 12 |
| CONCATENATE |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 12 |
| CORREL | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #N/A |
| COUNT | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 2 |
| COUNTA | 0 | 1 | 1 | 1 | 1 | 2 | 1 | 2 |
| COUNTBLANK | 1 | 0 | 0 | 0 | 0 | 0 | #VALUE! | 0 |
| COUNTIF | 0 | 0 | 0 | 0 | 0 | 1 | #VALUE! | 1 |
| COUNTIFS | 0 | 0 | 0 | 0 | 0 | 1 | #VALUE! | 1 |
| COVARIANCE.P | #DIV/0! | #DIV/0! | #DIV/0! | 0 | 0 | #DIV/0! | 0 | #N/A |
| COVARIANCE.S | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #N/A |
| CUMIPMT | #NUM! | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| CUMPRINC | #NUM! | -1 | -1 | #NUM! | -1 | #DIV/0! | -1 | -1 |
| DATE | 1 | 1097 | 367 | #NUM! | 21551 | #DIV/0! | 367 | 367 |
| DATEDIF | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| DATEVALUE | #VALUE! | #VALUE! | #VALUE! | -1 | #VALUE! | #DIV/0! | #VALUE! | #VALUE! |
| DAY | 0 | 3 | 1 | #NUM! | 28 | #DIV/0! | 1 | 1 |
| DAYS | -1 | 2 | 0 | #NUM! | 58 | #DIV/0! | 0 | 0 |
| DAYS360 | 1 | -2 | 0 | #NUM! | -59 | #DIV/0! | 0 | 0 |
| DB | 0 | 2.0010000000000003 | 0 | #NUM! | 57.99699999999999 | #DIV/0! | 0 | 0 |
| DDB | 0 | 2 | 0 | #NUM! | 58 | #DIV/0! | 0 | 0 |
| DOLLAR | $0.00 | $3.00 | $1.00 | ($1.00) | $59.00 | #DIV/0! | $1.00 | $1.00 |
| DURATION | 0.002777777777777778 | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| EDATE | 31 | 34 | 32 | #NUM! | 88 | #DIV/0! | 32 | 32 |
| EFFECT | #NUM! | 3 | 1 | #NUM! | 58.999999999999986 | #DIV/0! | 1 | 1 |
| EOMONTH | 59 | 59 | 59 | #NUM! | 91 | #DIV/0! | 59 | 59 |
| ERROR.TYPE | #N/A | #N/A | #N/A | #N/A | #N/A | 2 | #N/A | #N/A |
| EXACT | False | False | False | False | False | #DIV/0! | True | True |
| EXP | 1 | 20.085536923187664 | 2.718281828459045 | 0.36787944117144233 | 4.201210403790501e+25 | #DIV/0! | 2.718281828459045 | 2.718281828459045 |
| FACT | 1 | 6 | 1 | #NUM! | 1.3868311854568986e+80 | #DIV/0! | 1 | 1 |
| FIND | 1 | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #DIV/0! | 1 | 1 |
| FIXED | 0.00 | 3.00 | 1.00 | -1.00 | 59.00 | #DIV/0! | 1.00 | 1.00 |
| FLOOR | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| FLOOR.MATH | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| FORECAST | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! |
| FORECAST.LINEAR | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! |
| FORMULATEXT | #N/A | #N/A | #N/A | #N/A | #N/A | =1/0 | #VALUE! | #N/A |
| FV | -1 | -1 | -1 | -1 | -0.9999999999999998 | #DIV/0! | -1 | -1 |
| FVSCHEDULE | 0 | 6 | 2 | -2 | 118 | #DIV/0! | 2 | 2 |
| GEOMEAN | #NUM! | #NUM! | #NUM! | #NUM! | 59.000000000000014 | #DIV/0! | 1 | 1.414213562373095 |
| HARMEAN | #NUM! | #NUM! | #NUM! | #NUM! | 59 | #DIV/0! | 1 | 1.3333333333333333 |
| HLOOKUP | #N/A | #N/A | #N/A | #N/A | 1 | #DIV/0! | 1 | 1 |
| HOUR | 0 | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| IF | False | #VALUE! | 1 | 1 | 1 | #DIV/0! | 1 | 1 |
| IFERROR | 0 | 3 | True | -1 | 59 | 1 | 1 | 1 |
| IFNA | 0 | 3 | True | -1 | 59 | #DIV/0! | 1 | 1 |
| IFS | #N/A | #VALUE! | 1 | 1 | 1 | #DIV/0! | 1 | 1 |
| INDEX | 0 | 3 | True | -1 | 59 | #DIV/0! | 1 | 1 |
| INDIRECT | #REF! | #REF! | #REF! | #REF! | #REF! | #DIV/0! | #REF! | #REF! |
| INT | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| INTERCEPT | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #N/A |
| IPMT | 0 | -3 | -1 | 1 | -59 | #DIV/0! | -1 | -1 |
| IRR | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| ISBLANK | True | False | False | False | False | False | False | False |
| ISERR | False | False | False | False | False | True | False | False |
| ISERROR | False | False | False | False | False | True | False | False |
| ISEVEN | True | False | False | False | False | #DIV/0! | False | False |
| ISFORMULA | False | False | False | False | False | True | #VALUE! | False |
| ISLOGICAL | False | False | True | False | False | False | False | False |
| ISNA | False | False | False | False | False | False | False | False |
| ISNUMBER | False | False | False | True | True | False | True | True |
| ISODD | False | True | True | True | True | #DIV/0! | True | True |
| ISTEXT | False | True | False | False | False | False | False | False |
| LARGE | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 2 |
| LEFT |  | 3 | T | - | 5 | #DIV/0! | 1 | 1 |
| LEN | 0 | 1 | 4 | 2 | 2 | #DIV/0! | 1 | 1 |
| LN | #NUM! | 1.0986122886681096 | 0 | #NUM! | 4.07753744390572 | #DIV/0! | 0 | 0 |
| LOG | #NUM! | 0.47712125471966244 | 0 | #NUM! | 1.7708520116421442 | #DIV/0! | 0 | 0 |
| LOG10 | #NUM! | 0.47712125471966244 | 0 | #NUM! | 1.7708520116421442 | #DIV/0! | 0 | 0 |
| LOOKUP | #N/A | #N/A | #N/A | #N/A | 1 | #DIV/0! | 1 | 1 |
| LOWER |  | 3 | true | -1 | 59 | #DIV/0! | 1 | 1 |
| MATCH | #N/A | #N/A | #N/A | #N/A | 1 | #DIV/0! | 1 | 1 |
| MAX | 0 | 0 | 0 | -1 | 59 | #DIV/0! | 1 | 2 |
| MAXIFS | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! |
| MDURATION | 0.001388888888888889 | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| MEDIAN | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 1.5 |
| MID |  | 3 | T | - | 5 | #DIV/0! | 1 | 1 |
| MIN | 0 | 0 | 0 | -1 | 59 | #DIV/0! | 1 | 1 |
| MINIFS | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! |
| MINUTE | 0 | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| MIRR | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! |
| MMULT | #VALUE! | #VALUE! | #VALUE! | -1 | 59 | #DIV/0! | 1 | 1 |
| MOD | 0 | 0 | 0 | 0 | 0 | #DIV/0! | 0 | 0 |
| MODE | #N/A | #N/A | #N/A | #N/A | #N/A | #DIV/0! | #N/A | #N/A |
| MODE.SNGL | #N/A | #N/A | #N/A | #N/A | #N/A | #DIV/0! | #N/A | #N/A |
| MONTH | 1 | 1 | 1 | #NUM! | 2 | #DIV/0! | 1 | 1 |
| MROUND | 0 | 3 | 1 | #NUM! | 59 | #DIV/0! | 1 | 1 |
| N | 0 | 0 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| NETWORKDAYS | 0 | -2 | 0 | #NUM! | -42 | #DIV/0! | 0 | 0 |
| NOMINAL | #NUM! | 3 | 1 | #NUM! | 58.999999999999986 | #DIV/0! | 1 | 1 |
| NORM.DIST | 0.15865525393145702 | 0.9772498680518207 | 0.5 | 0.02275013194817932 | 1 | #DIV/0! | 0.5 | 0.5 |
| NORM.INV | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| NORM.S.DIST | 0.5 | 0.9986501019683699 | 0.841344746068543 | 0.15865525393145702 | 1 | #DIV/0! | 0.841344746068543 | 0.841344746068543 |
| NORM.S.INV | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| NORMDIST | 0.15865525393145702 | 0.9772498680518207 | 0.5 | 0.02275013194817932 | 1 | #DIV/0! | 0.5 | 0.5 |
| NORMINV | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| NORMSDIST | 0.5 | 0.9986501019683699 | 0.841344746068543 | 0.15865525393145702 | 1 | #DIV/0! | 0.841344746068543 | 0.841344746068543 |
| NORMSINV | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| NOT | True | #VALUE! | False | False | False | #DIV/0! | False | False |
| NPER | -1 | -1 | -1 | #NUM! | -1 | #DIV/0! | -1 | -1 |
| NPV | 1 | 0.25 | 0.5 | #DIV/0! | 0.016666666666666666 | #DIV/0! | 0.5 | 0.5 |
| OFFSET | 0 | 0 | 0 | 0 | 0 | 0 | #VALUE! | 0 |
| OR | #VALUE! | #VALUE! | True | True | True | #DIV/0! | True | True |
| PDURATION | #NUM! | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| PERCENTILE | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 2 |
| PERCENTILE.EXC | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| PERCENTILE.INC | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 2 |
| PERCENTRANK | #NUM! | #NUM! | #NUM! | #N/A | #N/A | #DIV/0! | 1 | 0 |
| PERCENTRANK.INC | #NUM! | #NUM! | #NUM! | #N/A | #N/A | #DIV/0! | 1 | 0 |
| PMT | -1 | -4 | -2 | 0 | -60 | #DIV/0! | -2 | -2 |
| POWER | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| PPMT | -1 | -1 | -1 | -1 | -1 | #DIV/0! | -1 | -1 |
| PRICE | 0.9979993844259667 | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| PRODUCT | 0 | 0 | 0 | -1 | 59 | #DIV/0! | 1 | 2 |
| PROPER |  | 3 | True | -1 | 59 | #DIV/0! | 1 | 1 |
| PV | -1 | -0.25 | -0.5 | #NUM! | -0.016666666666666666 | #DIV/0! | -0.5 | -0.5 |
| QUARTILE | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 1.25 |
| QUARTILE.EXC | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| QUARTILE.INC | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 1.25 |
| QUOTIENT | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| RANK | #N/A | #N/A | 1 | #N/A | #N/A | #DIV/0! | 1 | 1 |
| RANK.AVG | #N/A | #N/A | 1 | #N/A | #N/A | #DIV/0! | 1 | 1 |
| RANK.EQ | #N/A | #N/A | 1 | #N/A | #N/A | #DIV/0! | 1 | 1 |
| RATE | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| REPLACE | 1 | 1 | 1RUE | 11 | 19 | #DIV/0! | 1 | 1 |
| REPT |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 1 |
| RIGHT |  | 3 | E | 1 | 9 | #DIV/0! | 1 | 1 |
| ROUND | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| ROUNDDOWN | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| ROUNDUP | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| ROW | 1 | 2 | 3 | 4 | 5 | 6 | #VALUE! | 7 |
| ROWS | 1 | 1 | 1 | 1 | 1 | 2 | 1 | 2 |
| RRI | #NUM! | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| RSQ | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #N/A |
| SEARCH | 1 | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #DIV/0! | 1 | 1 |
| SECOND | 0 | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| SIGN | 0 | 1 | 1 | -1 | 1 | #DIV/0! | 1 | 1 |
| SLN | -1 | 2 | 0 | -2 | 58 | #DIV/0! | 0 | 0 |
| SLOPE | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #N/A |
| SMALL | #NUM! | #NUM! | #NUM! | -1 | 59 | #DIV/0! | 1 | 1 |
| SQRT | 0 | 1.7320508075688772 | 1 | #NUM! | 7.681145747868608 | #DIV/0! | 1 | 1 |
| STDEV | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | 0.7071067811865476 |
| STDEV.P | #DIV/0! | #DIV/0! | #DIV/0! | 0 | 0 | #DIV/0! | 0 | 0.5 |
| STDEV.S | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | 0.7071067811865476 |
| SUBSTITUTE |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 1 |
| SUBTOTAL | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #DIV/0! | #VALUE! | #VALUE! |
| SUM | 0 | 0 | 0 | -1 | 59 | #DIV/0! | 1 | 3 |
| SUMIF | 0 | 0 | 0 | 0 | 0 | 1 | #VALUE! | 1 |
| SUMIFS | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! | #VALUE! |
| SUMPRODUCT | 0 | 0 | 0 | -1 | 59 | #DIV/0! | 1 | 3 |
| SUMSQ | 0 | 0 | 0 | 1 | 3481 | #DIV/0! | 1 | 5 |
| SWITCH | #N/A | #N/A | #N/A | #N/A | #N/A | #DIV/0! | 1 | 1 |
| SYD | -1 | 2 | 0 | -2 | 58 | #DIV/0! | 0 | 0 |
| TEXT | 1 | 1 | TRUE | -1 | 1 | #DIV/0! | 1 | 1 |
| TEXTAFTER | #N/A | #N/A | #N/A |  | #N/A | #DIV/0! |  |  |
| TEXTBEFORE | #N/A | #N/A | #N/A | - | #N/A | #DIV/0! |  |  |
| TEXTJOIN | 1 | 1 | 1 | 1 | 1 | #DIV/0! | 1 | 1 |
| TIME | 0.0007060185185185185 | 0.1257060185185185 | 0.04237268518518519 | #NUM! | 0.45903935185185185 | #DIV/0! | 0.04237268518518519 | 0.04237268518518519 |
| TRANSPOSE | 0 | 3 | True | -1 | 59 | #DIV/0! | 1 | 1 |
| TRIM |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 1 |
| TRIMMEAN | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| TRUNC | 0 | 3 | 1 | -1 | 59 | #DIV/0! | 1 | 1 |
| UPPER |  | 3 | TRUE | -1 | 59 | #DIV/0! | 1 | 1 |
| VALUE | 0 | 3 | #VALUE! | -1 | 59 | #DIV/0! | 1 | 1 |
| VAR | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | 0.5 |
| VAR.P | #DIV/0! | #DIV/0! | #DIV/0! | 0 | 0 | #DIV/0! | 0 | 0.25 |
| VAR.S | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | #DIV/0! | 0.5 |
| VDB | 0 | 0 | 0 | #NUM! | 0 | #DIV/0! | 0 | 0 |
| VLOOKUP | #N/A | #N/A | #N/A | #N/A | 1 | #DIV/0! | 1 | 1 |
| WEEKDAY | 7 | 3 | 1 | #NUM! | 3 | #DIV/0! | 1 | 1 |
| WEEKNUM | 0 | 1 | 1 | #NUM! | 9 | #DIV/0! | 1 | 1 |
| WORKDAY | 2 | 4 | 2 | #NUM! | 60 | #DIV/0! | 2 | 2 |
| XIRR | #NUM! | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
| XLOOKUP | #N/A | #N/A | #N/A | #N/A | #N/A | #DIV/0! | 1 | 1 |
| XMATCH | #N/A | #N/A | #N/A | #N/A | #N/A | #DIV/0! | 1 | 1 |
| XNPV | 1 | 1 | 1 | #NUM! | 1 | #DIV/0! | 1 | 1 |
| XOR | #VALUE! | #VALUE! | True | True | True | #DIV/0! | True | False |
| YEAR | 1900 | 1900 | 1900 | #NUM! | 1900 | #DIV/0! | 1900 | 1900 |
| YEARFRAC | 0.002777777777777778 | 0.005555555555555556 | 0 | #NUM! | 0.15833333333333333 | #DIV/0! | 0 | 0 |
| YIELD | 0.9928295642581321 | #NUM! | #NUM! | #NUM! | #NUM! | #DIV/0! | #NUM! | #NUM! |
