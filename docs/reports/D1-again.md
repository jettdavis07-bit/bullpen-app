# The 151 fixes, tried a second time

`docs/reviews/checks.md` has the first round: 136 hold and 15 do not. This is a second and stricter round on January 1, 2027. Here a fix holds only if the case beside the reported one works as well: the other device, the smaller number, the second press. 53 of the 151 were tried before the round had to stop. 13 held, 37 had a gap or had broken something beside them, and 3 need a browser. Two more, asked-10 and asked-31, were repaired before their checks were finished. Nobody has tried the other 98 this way, and for those the first table is all there is.

Helpers on `claude-opus-5-6` were asked for at the highest effort. The tools do not show which effort they ran at, so that is not claimed here.

## What was found and repaired

| ID | What still went wrong | Now |
|---|---|---|
| asked-1 | The sum for a finding left out what the letters had counted already | The sum is what the final bids take off |
| asked-2 | The last page of a deal could name a buyer who had left, or the wrong price of oil | It names who bought, or says that nobody did |
| asked-3 | "Depreciation goes up by $10m" hardly ever came up in a first round | It comes up in more than a quarter of them |
| asked-10 | The interviewer could doubt the same student again and again | One doubt in an interview |
| asked-12 | "Show me" in a deal still cost trust | It costs none, also after a reload and "Use it again" |
| asked-13, 14, 15, 17, 18, 19 | Six sample answers said how to prepare and did not answer | They answer. Where the figures have to be from this week, the card says that ours are made up |
| asked-19 | Seven questions of "Why this firm" never came up in an interview | All twelve can |
| asked-22 | A follow-up that two other questions ask as well | A new one |
| asked-31 | The interviewer could leave out a figure because the same digits stood in a longer one | It leaves out only what the question has said |
| phone-1 | On a phone held sideways, the bar at the top covered the question | The bar scrolls away when the screen is low. Measured by nobody yet |
| phone-2 | $6m for $5.9m was wrong, without a reason | The note says that one decimal counts below $10m |
| phone-3 | "An easy one first" stood over hard questions for people who do well | Only over easy ones |
| phone-6 | The note about too many zeros knew $ millions only | Billions and shares as well |
| phone-7 | A lone minus counted as an answer, or stopped a page without a word | It is read as an empty field |
| phone-8 | Hint and Show me were small on a tablet and a phone held sideways | Large wherever fingers are used |
| phone-11 | 9.5% too low was wrong although "within 10%" counts, and the red note said "Almost exactly" | It counts, and that note comes only with a right answer |
| phone-12 | The count of answers still missing took in answers that do not count | It counts the ones that do |
| phone-13, 15 | Progress could drop an open session, and named another skill than Today | It carries on, and both name the same one |
| phone-16 | "None went right" after a lesson that was nearly right | It says how close they were |
| phone-17 | On a phone, copying right as the text said could wipe out the formula | The text says first how to select the row |
| rough-8 | Notes about a person and a ticked question from two devices | Each part is kept on its own |
| rough-10, 13 | Start over and Undo could leave or lose sheets with a slow account or a wrong clock | Both wait for the account and ask it for its newest time |
| rough-12 | A phone that keeps nothing said so only in Preferences | The bar and the first page say it |
| rough-15 | A date could not be emptied with the keyboard | It can |
| rough-16 | A page opened without a connection never found its account again | It asks again, and at once when the connection is back |
| rough-17 | "Ready" for ten minutes while the account did not answer, and "Not saved" after it was | Both states are right |
| rough-18 | Older interviews without a time zone stood at the wrong hour | The firm's own record is used |
| rough-19 | Stop moved the keyboard out of the box | It stays in the box |
| rough-20 | A prep sheet kept 12 of 20 questions, and long links to a call were cut | It keeps them all |
| rough-21 | A clock that was ahead could hide a saved sheet | The start of a sheet comes from the same clock as its saves |
| sheet-16 | The note above the grid showed its markup | It is plain text |
| sheet-20 | `=2xC5`, `=(C5+C6)x3` and `=2x0.5` were corrected to something wrong | The x becomes a times sign |
| sheet-21 | After Next, Undo did nothing and a screen reader said nothing | Both work |

Held as they were: asked-16, 20, 21; phone-10, 14, 18; rough-9, 11, 14; sheet-17, 18, 19.

## Corrections from the reviews

R6, R7, R8, R9 and R15 had open findings. These are in: the follow-up on owning 1% of the common shares, the tax rate in the question about a $10 fall in oil, the questions about the snack deal that need their own figures, the sentences on goodwill and intangibles in an asset deal, a founder who buys a SAFE, a yearly return worked out from a few months, two companies that tie on growth, a buyer without profits, barrels that nobody bought, "the group" for two different groups, tax "at 25%", and two lines that quoted a Treasury yield of one day.

`XIRR` and `XNPV` now give `#VALUE!` for a number that is no date, as Microsoft's page says. Desktop Excel was not at hand to compare.

The strict tests that were worth keeping are in `test/again/`. They run whole apps side by side on a pretend account that can be slow, silent or gone.

## Left as it is

- **Two wrong answers that lead to the same number.** The reviews list many. `check()` shows both notes on purpose, so nothing is marked wrongly.
- **phone-5.** Most drills still do not link their first hard word to the glossary.
- **rough-8, the rest.** "Tell me about yourself", "next time", "How did it go?" and a story begun empty on a laptop are still one cell each: when two devices change them while one is offline, the later one stays. The public page has no account, so this can only happen on claude.ai.
- **rough-2.** A deal open on two devices at once was not tried to the end.
- **The length of an interview.** Changes to it were tried and not judged, so they are not in.
- **phone-4 and sheet-22** need a real browser with a phone's size and a keyboard.
