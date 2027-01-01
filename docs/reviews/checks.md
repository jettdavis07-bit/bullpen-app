# D1 checks: trying all 151 findings

A second and harder round found gaps in 37 of the fixes that it tried. They and their repairs are in [D1-again](../reports/D1-again.md), and where the two differ that one is newer.

Verified on branch `work/D1` starting from `origin/main` (`50b492a`), before applying repairs. Each finding was exercised against `dist/` in Chromium or through Vitest, happy-dom, or engine probes under `.tmp/checks/`.

Summary: 136 Holds, 15 Does not hold, 0 Broke something else, 0 Could not try (151 total).

## Rough connections, two devices, wrong clocks, closed pages

| ID | Result | Note |
|---|---|---|
| rough-1 | Holds | Typing `021027` in Add a date converts to `2027-02-10`, saves `Feb 10`, and past date `2026-01-14` reports it moved under Earlier. |
| rough-2 | Holds | `Store.watchCell()` detects concurrent writes across devices, and `DealPage.tsx`, `Desk.tsx`, and `RoomScreen.tsx` block stale saves. |
| rough-3 | Holds | `Today` updates from `is tomorrow.` to `is today.` on both `visibilitychange` and the 4:00 AM timer rollover. |
| rough-4 | Holds | `src/ui/task/draft.ts` persists unfinished answers and the hall question `item` id in `sessionStorage`. |
| rough-5 | Holds | Older offline model sheets do not overwrite newer account sheets, and `bigGet()` compares timestamps first. |
| rough-6 | Holds | `restore(copy, 'add')` returns `changed: 0` after an edit, while `restore(copy, 'back')` restores the saved value. |
| rough-7 | Holds | `Store` exposes `isLooking` and `isJoined`, so `Shell.tsx` shows the Looking screen with `Start new` after 10 seconds instead of the welcome flow. |
| rough-8 | Does not hold | Story fields merge separately via `kit.parts`, but offline person notes and a laptop tick on the same day still split into two talks in `src/firms/Person.tsx:31` and `src/firms/data.ts:95`. |
| rough-9 | Holds | `books` and `tapes` copy into a fresh account, survive a slow connection, restore with `back` and undo, and never overwrite a newer sheet. |
| rough-10 | Holds | `startOver()` clears local disk and account `lists/` drawers, retrying sweeps after a timeout. |
| rough-11 | Holds | Two tabs writing separate stories to a shared disk merge both keys without overwriting. |
| rough-12 | Holds | When storage fails (`memoryDisk(false)`), `Store` reports `nowhere`, and both the dock bar and Preferences say nothing is kept. |
| rough-13 | Holds | Loading Robin's copy as Alex shows a confirmation dialog with date, name, answer count, warning, Cancel, and Undo. |
| rough-14 | Holds | Writing after a future-clock cell stamps at least `was[0] + 1`, so the latest edit wins after reload. |
| rough-15 | Holds | `DateInput` keeps typed `0002-02-10` without resetting and emits `null` until a valid year is entered. |
| rough-16 | Holds | After a broken account connection, `Store` reconnects automatically and syncs pending edits. |
| rough-17 | Holds | A hanging write moves from `Saving` to `stuck` and retries without blocking other firms; start-up timeout moves from `Ready` to `stuck`. |
| rough-18 | Holds | `nextDate()` skips a finished 10:00 AM interview at 12:05 PM, shows the 4:00 PM call, and returns `null` at 8:05 PM. |
| rough-19 | Does not hold | For Gemini (fixed on `work/H7`): on `origin/main` `src/practice/AskAbout.tsx:60` renders Stop and Ask without `key` or `type="button"`. |
| rough-20 | Holds | `TextArea` at `maxLength` renders the status notice `This box holds 12,000 characters. Check that the end is here.` |
| rough-21 | Holds | `src/models/Desk.tsx:36,63` uses a 250 ms debounce and registers `pagehide` in capture phase (see `sheet-9` for `<250 ms` async reload caveat). |
| rough-22 | Holds | `understand()` warns on mixed day-first and ambiguous dates and flags left-out rows; ambiguous dates default to month-first and per-line CSV text still blames a comma without the firm name. |
| rough-23 | Holds | `openDialog()` closes automatically when navigation changes the route on Back. |
| rough-24 | Holds | `StoriesScreen.tsx:130-145` aborts Claude requests after 30 seconds with a timeout message and provides a Stop button. |
| rough-25 | Holds | `CameraScreen.tsx:65-69` listens for track `ended`, stops recording, and tells the user the camera or microphone disconnected. |
| rough-26 | Holds | `src/core/voice.ts:65,91-93` sets `starting` immediately and keeps unfinished partial words with a notice if listening stops. |
| rough-27 | Holds | Storing a 260 KB value in `books/huge` switches `store.state` to `stuck` (`Not saved to your account yet`). |

## Ninety days of practice in fast motion

| ID | Result | Note |
|---|---|---|
| months-1 | Holds | 342 accounting-only answers leave `known=false`, and 18 accounting plus 1 EV and 1 valuation answer also stays `known=false`. |
| months-2 | Holds | Average 5-minute users reach level 2 on day 1, and 99% right students reach level 3 on days 8 to 9 with zero Strong topics lacking level 2. |
| months-3 | Holds | Reviewing earlier, later, or at the same time each day all schedule `0, 1, 3, 10, 29`, with the day turning at 4:00 AM local time. |
| months-4 | Holds | Today renders the upcoming date as a button, and Firms offers `Change the date` beside `Say which` for unassigned interviews. |
| months-5 | Holds | Interview day shows `Open today's interview` and hides `What would raise it most`, the lesson, and the longer task (note: no day-after prompt on Today). |
| months-6 | Holds | Automatic warm-ups label items `At your level` and never `You picked this`; user-picked sessions keep `pick`. |
| months-7 | Holds | With energy ticked and an interview in 21 days (5 min/day), energy averages 14.0% share and 2.8 of 4 main skills (`energy.nav` reached in 2 of 8 lives). |
| months-8 | Holds | Today recommends the top open gain, and it appeared in 51 of 75 (68.0%) next 5-minute sessions across 30 days. |
| months-9 | Holds | Spread between `new`, `some`, and `ready` shrinks to 0.31 at day 30 and 0.09 at day 90. |
| months-10 | Holds | Last day before an interview serves 0 of 89 unseen items at 120 minutes and 0 of 4 unseen at 5 minutes, prioritizing open misses. |
| months-11 | Holds | After 30 LBO-only answers, Today says your answers are all on a few topics so far and suggests a mixed warm-up. |
| months-12 | Holds | `nextSkill()` picks `acct.is` after beginner misses, and `Session.tsx:96` sorts missed lessons by `foundations()` descending. |
| months-13 | Holds | After 3 consecutive misses on days 0, 1, and 2, the card rests until day 6 in mixed practice. |
| months-14 | Holds | Weak 20m/90d students unlock 55 of 83 skills including all core technical skills (only `fit.*` stays outside drills). |
| months-15 | Holds | Expert users on days 55 to 70 receive 12.5% level 1, 39.8% level 2, and 47.7% level 3. |
| months-16 | Does not hold | Intentional `Not changed` in `testers.md`: day 1 and day 8 offer the same unopened deal and model in sequence. |
| months-17 | Holds | `Hallway` excludes seen items and persists `hall-offer` so re-renders keep the same question all day. |
| months-18 | Holds | Houston evenings 19:15 to 20:20 and 21:15 to 22:25 count as 1 day (`solid`), while crossing 4:00 AM counts as 2 days (`strong`). |

## Spreadsheet models

| ID | Result | Note |
|---|---|---|
| sheet-1 | Holds | Tab and Shift+Tab move horizontally across unlocked cells in `dcf.empty-page`, `lbo.empty-page`, and `energy.nav-hour`. |
| sheet-2 | Does not hold | Unshared cell leaks are gone, but missing `$` on the discount factor blames `WACC (C6)` and `flex()` returns `works: true` (`src/sheet/engine/grade.ts:163`). |
| sheet-3 | Holds | `.sh-line` stays fixed at 46 px when selecting marked vs unmarked cells, so grid rows do not jump. |
| sheet-4 | Holds | `lbo.paper` step 1 and `acct.days` step 2 mark typed constants inside formulas as `typed` (`half`) while allowing literal `365`. |
| sheet-5 | Does not hold | For Gemini (`src/content/models/kit.ts`, `src/sheet/ui/state.ts`): blue inputs stay locked in `lbo.paper` and `dcf.empty-page`, and `editor.ts:409` says `fixed for the test` on non-test labs. |
| sheet-6 | Holds | Fill-right omitted `$` on `lbo.paper` steps 1 and 2 names the empty cell and advises `$` (`F4`); vertical fill-down still omits the `$` hint. |
| sheet-7 | Holds | Trailing operators place the caret at the end of the formula so typing completes it instead of replacing the operator. |
| sheet-8 | Holds | Resuming `acct.days` on desktop restores keyboard focus to the grid; two-sheet tab restore remains deferred. |
| sheet-9 | Does not hold | For Gemini (`src/models/Desk.tsx:36,62`, `src/models/state.ts:38`): edits survive after 250 ms, but reloading at 0 ms or 100 ms loses them because `pagehide` runs an async write. |
| sheet-10 | Holds | Empty-page tests block inserting or deleting inside/above locked rows and columns and allow it below/right. |
| sheet-11 | Does not hold | For Gemini (`src/models/models.css:76`): at `1280x800`, `.model-side` stays 384 px wide so the last year is clipped by 16 to 49 px. |
| sheet-12 | Holds | Formula view (`Ctrl+\``) keeps columns A and B un-widened so frozen row labels stay visible. |
| sheet-13 | Does not hold | Error reasons and grey-box `reading()` are fixed, but `whyError()` in `src/sheet/engine/review.ts:164` still labels empty `C99` as `Growth, every year (C99)`. |
| sheet-14 | Holds | On `lbo.paper` IRR (`C36`), common wrong formulas append `Look at the hint.` |
| sheet-15 | Holds | Dragging past the right edge waits 250 ms and auto-scrolls at about 3.3 columns per second near the edge. |
| sheet-16 | Holds | Carried cells show a muted grey `=` instead of a red `½`, and carried notes render grey. |
| sheet-17 | Holds | `Models.tsx` displays `Done` when no cells were shown and `Done, some cells shown` only when `k.shown.length > 0`. |
| sheet-18 | Holds | `End` enters `End mode`, arrows jump to block edges, `End+Shift+Right` selects the row, and `Escape` cancels. |
| sheet-19 | Holds | `heard('select-all', ['Ctrl+Shift+8'], false)` returns `right` on Windows and Mac. |
| sheet-20 | Holds | `=2x3`, `=2X3`, `=10x20`, `=2x3+1`, and `=2x3*4` offer `*` replacements; `=2x3.5` and `=2x3x4` still offer `=2*x...`. |
| sheet-21 | Holds | On a phone in `lbo-sources`, tapping strip `Next` keeps the key bar open and moves focus to `C18`. |
| sheet-22 | Holds | `Ctrl+1` Format dialog opens with focus on the Number `<select>` instead of the close button. |

## Keyboard and accessibility

| ID | Result | Note |
|---|---|---|
| keys-1 | Holds | `Ask about this` focuses the textarea, and Enter sends to Claude without advancing the session. |
| keys-2 | Holds | In `Four-cent bolts`, `#deal-go` starts with `data-idle="1"` and Enter leaves trust unchanged. |
| keys-3 | Holds | Pressing Enter twice on an ordering button moves the item twice and keeps focus on the same button. |
| keys-4 | Holds | `acct.days` shows `Shift+F6 leaves the sheet`, binds `F9` to `Next step`, and links the task text via `aria-describedby`. |
| keys-5 | Holds | Forced-colors mode adds 3 px outlines on checked, picked, and focused controls and `CanvasText` chart styles. |
| keys-6 | Holds | Sort rows use roving `tabindex`, Right arrow moves and checks, and `.sort-bin:focus-visible` uses an inset outline. |
| keys-7 | Holds | At `320x256` (400% zoom), `.task-foot` switches to `position: static`. |
| keys-8 | Holds | Pressing Enter on a focused `<summary>` toggles `<details>` without advancing the question. |
| keys-9 | Holds | Checked sort answers add a check icon and hidden `(right answer)` text. |
| keys-10 | Does not hold | First `Escape` blurs the input cleanly, but the second exits to `#skill-acct-wc` with no drill resume (`src/practice/SkillPage.tsx:67`). |
| keys-11 | Holds | Prompts render as `role="heading" aria-level="2"` and `#next` links to the verdict via `aria-describedby`. |
| keys-12 | Holds | Focus moves to new content after Compare with a good answer, Finish, hints, and Welcome step changes. |
| keys-13 | Does not hold | Leaving statement lines blank stops wrapping, but Enter stalls on `Deferred revenue` because `toLast()` focuses disabled `Think so` (`src/ui/Statement.tsx:40`, `src/ui/task/TaskView.tsx:58`). |
| keys-14 | Does not hold | Preferences and menus hold, but welcome `.input:focus` and `.on-field .choice-chip` outlines are blue on blue (`src/ui/controls.css:235,306-312`). |
| keys-15 | Holds | Welcome step 1 Next puts focus on step 2's first input rather than step 2's Next button. |
| keys-16 | Holds | With a delayed account answer, the app shows `Bullpen` and `Looking for your work` with no welcome flash. |
| keys-17 | Does not hold | At `640x400`, `.sh-editor` clears row 1 but extends 3 px past the bottom of `.sh-scroll` (`src/sheet/ui/GridView.tsx:80`). |
| keys-18 | Holds | Puzzle notes, hints, Search empty status, and `MatchAnswer` all announce via `role="status"`. |
| keys-19 | Holds | Welcome step 1 has zero horizontal overflow at `360x740` and `320x568`. |
| keys-20 | Holds | `MatchAnswer` includes hidden `Wrong, should be ...` text and maps letter keys to choices. |
| keys-21 | Does not hold | After `Show me` on a deal task, `#deal-go` gets focus 550 px below the viewport because `if (!asked)` skips `scrollIntoView` (`src/deals/SceneView.tsx:95`). |
| keys-22 | Does not hold | `Slider`, `MissRow`, `DateForm`, and `DateInput` hold, but `Raise` in `src/progress/Progress.tsx:86` leaves `Practice` and `Lesson` buttons without skill names. |
| keys-23 | Holds | `.input` border is `#696e7d` (~5.1:1), dark welcome placeholder is `#5b6273`, and session step bars distinguish right and wrong by height and hidden text. |
| keys-24 | Holds | `abc` and `3,10x` show `I cannot read that as a number.` and keep check buttons disabled. |
| keys-25 | Holds | Practice interview hides the `Space` key badge while the textarea has focus and restores it on blur. |
| keys-26 | Holds | In `Four-cent bolts`, trust changes from 55 to 51 and the ledger reports `Amparo's trust -4` (`src/deals/engine/model.ts:306`). |

## First week on a phone

| ID | Result | Note |
|---|---|---|
| phone-1 | Holds | Landscape phone keypad stays below the active cell across `844x390`, `667x375`, and `932x430` via `scroll-padding-block-end: 250px`. |
| phone-2 | Holds | `wholeRounding()` accepts whole-number roundings like `28`, `31`, `55`, `13`, and `-28` while rejecting `28.0` and trap collisions. |
| phone-3 | Holds | `plan()` omits `'warm'` on the fallback so missed-all, fresh, and non-due items keep their true reason. |
| phone-4 | Holds | Welcome `Next` button sits above the name plate across `360x640`, `375x667`, `390x664`, and `390x844`. |
| phone-5 | Holds | All 17 `[[...]]` glossary links in `discount.ts`, `bridge.ts`, `wc.ts`, and `cf.ts` resolve cleanly and `discount.ts` spells out NPV. |
| phone-6 | Holds | `diagnose()` and `estimate()` explain the millions unit mistake for `1e6x` inputs and format large ratios with commas. |
| phone-7 | Holds | App keypad ignores a second decimal point, unreadable inputs show a clear message, and Check stays disabled. |
| phone-8 | Holds | On a `390x844` phone, `Hint` sits at left (`44x44`) and `Show me` sits flush right (`66x44`). |
| phone-9 | Holds | Clicking `Show me` in `acct.cf` marks the drill `(tried)` with no check icon. |
| phone-10 | Holds | Practice links `See the lessons` to `#lesson`, and Find `lessons` lists the Lessons page first. |
| phone-11 | Holds | `estimate()` says `Exactly.` under `1.005` and avoids repeating the tolerance text. |
| phone-12 | Holds | After 1 answer, Today counts down `19 more answers` matching Progress. |
| phone-13 | Holds | Progress shows `Carry on, 6 left` when a session is open and opens `#session` without replacing it. |
| phone-14 | Holds | Today hides `.hero-plan` while an open session is shown. |
| phone-15 | Holds | Today and Practice recommend the same skill (`Choosing a valuation method`) once readiness is known. |
| phone-16 | Holds | `lookBack()` says `not fully right` when at least half of non-right attempts scored 0.5 or more. |
| phone-17 | Holds | `#model-acct-days`, all 5 model files, and `src/models/Lab.tsx:45` include the phone menu Copy right hint. |
| phone-18 | Holds | `dcf.discount/npv` one-year simple-discount trap names the mistake when checked. |
| phone-19 | Holds | `Hallway` keeps the same question across navigation via `hall-offer`. |
| phone-20 | Holds | Lesson rows on `390x844` render as a 3-column single-line grid. |
| phone-21 | Holds | Reduced `.tab` padding lets `Interviews` peek in on `390x844`, `375x667`, and `360x640`. |
| phone-22 | Holds | Welcome at `360x640` and `360x780` has zero horizontal overflow. |
| phone-23 | Holds | Welcome energy checkbox has a white outline on blue unchecked and white fill with blue check when checked. |
| phone-24 | Holds | Flag modal textarea on `390x844` has 2 rows and zero clipping. |
| phone-25 | Holds | All 5 wording items hold (`1 time in 10`, `three lines`, `3 things to fix.`, `use +/-`, and garbled reply omits `Try again.`). |

## Banker review of questions and deals

| ID | Result | Note |
|---|---|---|
| asked-1 | Holds | `due(s)` excludes early-disclosed snags from `meet.price` sums across `wells`, `gifts`, and `bolts` (minor leftover count wording in `wells.ts:153` and `meetings.ts:112`). |
| asked-2 | Holds | `wells` `full` plus Blue Norther `No` sets `notes.fell = 2`, explains Gail said no, and shows the dedicated `full`-vs-`wait` sentence. |
| asked-3 | Holds | Across 240 simulated first rounds, the first two finance questions are `asks === 5`, `level <= 2`, and weighted by `CLASSIC_WEIGHTS` 100% of the time. |
| asked-4 | Holds | Zero `fit.markets` or `fit.deals` items received an `about yourself` lead across 240 simulated first rounds. |
| asked-5 | Holds | `fit.deals-05` is in `LEFT_OUT` and appeared 0 times across 240 simulated first rounds. |
| asked-6 | Holds | Trade terms appear in short answers (minor note for Gemini: `desk.docs-01` short answer still says `the book` without `CIM`). |
| asked-7 | Holds | `acct.link-11` covers all 3 statements and both joins with verified math (for Gemini: `src/content/questions/`). |
| asked-8 | Holds | `ma.process-10` covers strategic vs financial buyers with verified math (for Gemini: `src/content/questions/`). |
| asked-9 | Holds | `fit.behav-12` covers team conflict with fair framing, resolution, and trap (for Gemini: `src/content/questions/`). |
| asked-10 | Holds | `src/interview/reply.ts:75` tells non-Theo interviewers they may once push back on a right technical answer with `Are you sure?`. |
| asked-11 | Holds | `fit.behav-13` covers multiple simultaneous deadlines, ranking, and early notice (for Gemini: `src/content/questions/`). |
| asked-12 | Does not hold | Engine `shown: true` works, but `src/deals/DealPage.tsx:53` omits `shown: true` so clicking `Show me` live in `#deal-wells` drops Gail's trust by 5 instead of 1. |
| asked-13 | Holds | `mkts.macro-07` covers deal market conditions, spreads, and Fed last move with live lookup sources (for Gemini: `src/content/questions/`). |
| asked-14 | Holds | `energy.basics-09` covers oil and gas future, transition, gas/LNG, and OPEC+ (for Gemini: `src/content/questions/`). |
| asked-15 | Holds | `energy.finance-07` covers an oil and gas deal template with verified per-acre math (for Gemini: `src/content/questions/`). |
| asked-16 | Holds | `desk.role-10` compares boutique, middle-market, and bulge bracket banks (for Gemini: `src/content/questions/`). |
| asked-17 | Holds | `fit.markets-08` covers allocating $1m and looking up the S&P 500 forward P/E (for Gemini: `src/content/questions/`). |
| asked-18 | Holds | `fit.markets-09` covers following an industry, two metrics, trend, and downside risk (for Gemini: `src/content/questions/`). |
| asked-19 | Holds | `fit.why-11` covers networking contacts and honest prep when talking to nobody (for Gemini: `src/content/questions/`). |
| asked-20 | Holds | `fit.behav-14` and `fit.behav-15` cover disagreeing with a boss/professor and handling an obstacle (for Gemini: `src/content/questions/`). |
| asked-21 | Holds | `desk.excel-06` covers honest Excel level, project built, formulas, and one gap (for Gemini: `src/content/questions/`). |
| asked-22 | Holds | `acct.link-12` covers balance sheet projection, three-statement links, and circularity (for Gemini: `src/content/questions/`). |
| asked-23 | Holds | All 8 standalone cards exist with zero missing IDs (for Gemini: `src/content/questions/`). |
| asked-24 | Holds | All 8 cards exist with verified math and terms (for Gemini: `src/content/questions/`). |
| asked-25 | Holds | `wells`, `gifts`, `bolts`, and `meetings.ts:66` add QoE and diligence framing, and `bolts.ts:72` treats Cantu as an S corp. |
| asked-26 | Holds | Simulated 20m and 30m first rounds include themed stories 20 of 20 times across all interviewers. |
| asked-27 | Holds | Simulated 30m fit interviews with Theo cap stories at 5 with bridge lines in 12 of 12 runs. |
| asked-28 | Holds | All 4 superday interviewers say `today` in `byeLine()` when `ground` is set. |
| asked-29 | Holds | `seatPlan()` sets `repeatOpen: true` on seat 2 only, opening with `i:fit.story/open-again` when seat 1 opened. |
| asked-30 | Holds | `desk.excel-01`, `desk.excel-04`, `desk.format-01`, and `acct.da-08` are in `LEFT_OUT` and appeared 0 times in 240 simulations. |
| asked-31 | Holds | `aloud()` omits exact facts already in `prompt` across all 16 `ev.bridge` drills. |
| asked-32 | Holds | `diagnose(0, ...)` returns `undefined` for `27.2` and `0.02` while preserving explicit zero traps. |
| asked-33 | Holds | `fit.behav-02` ends on the plain fact and `lbo.basics-04` gives one breath plus one reason (minor note for Gemini: `mkts.macro-06` still omits an example level). |
