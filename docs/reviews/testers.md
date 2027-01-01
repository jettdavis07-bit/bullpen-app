# What six testers found

On December 31, 2026, six fresh reviewers (AI models that had not seen the app) used Bullpen the way people would, each with one kind of trouble in mind. They wrote down 151 things. The teams recorded fixes for 150 of them, including rough-19 and sheet-5. They left months-16 unchanged. Part D1 tries them all again (`docs/briefs/d1-try-every-fix.md`). **Try each one before you change anything**: a finding can be wrong, and a fix can be worse than the fault.

The plan for them, in order, is in `docs/HANDOFF.md`. When you have dealt with one, write **Done** or **Not changed**, with the reason, behind its number here. The line numbers are those of commit `7be2a7d`.

## A bad connection, two devices, wrong clocks, closed pages

What already worked well: Closing the tab in the middle of a lesson, a session, a deal, an interview, a story, notes or a model keeps everything except the half-typed answer to a question. When the account refuses writes for a while, everything arrives within a minute after it works again. Being impatient does no harm: double clicks and five times Enter made nothing twice and skipped nothing. The practice interview goes on when Claude says nothing, errs, is over its limit, is not allowed, talks nonsense or never answers. A refused microphone or a missing camera is explained in plain words, with a way to go on. Bringing in a list copes with columns in any order, semicolons, quotes with line breaks, HTML and 500 rows (about a second). The same list again says 'All 500 firms are here already', and it asks where the list and the app disagree. Midnight, 4 AM, New Year, the clock change and Houston to London ('10:00 AM Central, 4:00 PM for you') are right, and all 32 made-up addresses land somewhere sensible.

### rough-1: serious. **Done.**

Where: Firms, a firm, Add a date (laptop, date typed with the keyboard). Also the welcome, 'Your next interview, if you have one'

- Steps: Open a firm, press Add a date, click into Day and type 02/10/27 (the keys 0 2 1 0 2 7), type 'First round' as the name, press Save.
- What happens: The form closes and the page says 'Saved. The first screen shows it too.' The date is then shown nowhere: not on the firm (no 'Earlier' either), not on the Firms page, not on the first screen. The account holds 0027-02-10. In the welcome the same typing is dropped without a word: no date is saved and the first screen says only 'Tuesday, January 12.' With 02102027 both work. The same 'The first screen shows it too' also comes for a day last year (2026-01-14), which only goes under 'Earlier'.
- What should happen: 02/10/27 is February 10, 2027. If the page cannot use a date it says so and keeps the form open.
- Why: src/firms/forms.tsx:44 only checks that the day is not empty, and :48 always says 'The first screen shows it too'. src/core/time.ts:18 isDay() is false for years below 100, so everything that reads the dates leaves it out. src/today/Welcome.tsx:24 drops it in silence.
- A way to fix it: In TextInput (src/ui/controls.tsx:110), when a date field is left, turn a year below 100 into 20xx (src/firms/when.ts:6 already does that for lists). In both places refuse a day that is not isDay(), with 'Check the year.' Say 'The first screen shows it too' only when the day is not over.

### rough-2: serious. **Done.** Screens watch the copy they opened and stop stale saves. See the deal and unfinished-work tests.

Where: A deal, a spreadsheet model or a practice interview that is open on two computers, connection fine all the time

- Steps: Deal: open #deal-gifts at home and make a few decisions, leave the page open. In the library open the same deal and go on for seven scenes. Back home, make one decision on the page that is still open. Open the deal again in the library. The same with a model (home types one cell) and with an interview (the phone finishes it, the laptop is still in the room and finishes it too).
- What happens: The page at home still shows the old place and one click there writes over everything done since. Deal: the library had reached 'Who gets a call' and is back at 'Who it is like'. Model: the library had '2 of 4, nothing to fill in' and now sees '1 of 4, 4 to fill in'. Interview: the conversation with the answer from the phone is replaced by the one from the laptop. Nothing says so on either computer.
- What should happen: The page that was left open shows the newer state when I come back to it, or at least does not overwrite it.
- Why: src/deals/DealPage.tsx:28 'const [o, set] = useState(first)', src/models/ModelPage.tsx:25 'const [work, open] = useState(first)', src/interview/RoomScreen.tsx:25 and :35: each keeps its own copy from when it was opened and never looks at what arrives.
- A way to fix it: Remember the time of the copy that was opened. When a newer one arrives (or, at the least, before saving), open that one and say 'You went on with this on another device.' For an interview that is already over, go to its report instead of saving.

### rough-3: serious. **Done.**

Where: First screen, laptop and phone, left open overnight

- Steps: Open the first screen on Wednesday at 9 PM, with a first round on Thursday. Leave it open (or lock the phone). Look at it again on Thursday at 8 AM.
- What happens: On the morning of the interview it says 'Wednesday. First round with Grackle & Pine is tomorrow.' It still says so two minutes later. Only a reload gives 'Thursday. First round with Grackle & Pine is today.' The Firms page does keep up.
- What should happen: The right day whenever I look at it.
- Why: src/today/Today.tsx:25 (today()) and :31 (nextDate()) are only worked out when something else makes the page draw itself again.
- A way to fix it: Draw the first screen again on visibilitychange and when the day turns (at 4 AM).

### rough-4: serious. **Done.** A tab keeps its unfinished answer and hall question through reloads when session storage is available.

Where: Any answer box in a session, the hall question on the first screen, and a calculation inside a deal (phone and laptop)

- Steps: Start a session, type or speak an answer to 'Walk me through a cash flow statement.', do not press the button yet, wait five seconds, reload the page.
- What happens: The box is empty. The same for four numbers of a drill, for the numbers in a deal's calculation and for the hall question, which is even replaced by another question. The puzzle, models, interviews, notes and stories do keep what was typed.
- What should happen: What I typed or said is still there, as everywhere else in the app.
- Why: src/ui/task/TaskView.tsx:45 and src/ui/task/draft.ts:5-8: the draft is kept in the memory of the page only.
- A way to fix it: Write the one draft that draft.ts holds to the device as well (a second after the last key), and read it back at the start. Keep today's hall question fixed while there is a draft for it.

### rough-5: serious. **Done.**

Where: Spreadsheet models on two computers, after one of them was without a connection or was closed quickly

- Steps: Computer A loses its connection, types one cell of a model and is closed. An hour later computer B finishes steps 1 and 2 of the same model and says 'Saved'. Then open A again with a connection and only look at the first screen.
- What happens: A sends its old sheet and the account now holds the sheet of 14:05 in place of the one of 15:05. A and every other device show '2 of 4, 9 to fill in': the nine cells of step 2 are empty again, and so are five of the six cells of step 1, which counts as done. Only B's own browser still has the work. With a good connection, and A closed about a second after typing, it happened one time in five.
- What should happen: The newer sheet wins, as it does for everything else.
- Why: src/core/store.ts:361 sendOne() writes without looking at the time of the copy in the account, and :343 bigGet() returns an unsent copy from this device even when the one in the account is newer.
- A way to fix it: In sendOne() read the account's copy first and send only when ours is newer; otherwise keep theirs. In bigGet() compare the times in the unsent case too.

### rough-6: serious. **Done.**

Where: Preferences, Load a copy

- Steps: Save a copy. An hour later delete a story, remove a firm and write 'oops' over 'Why this firm'. Load the copy.
- What happens: The page says 'Your copy is back.' The story is still gone, the firm is still gone and the text is still 'oops'.
- What should happen: The reason to have a copy is to get back what I deleted. If nothing was brought back, it should not say that it was.
- Why: src/core/store.ts:322-337 restore() merges by time, and a deletion is newer than the copy. It returns how many things it changed, and src/settings/Preferences.tsx:23 ignores that and always says 'Your copy is back.'
- A way to fix it: Ask what is wanted: 'Add what is missing' or 'Put everything back as it was on January 12', where the second writes the cells of the copy as new. Say how many things came back, and 'Nothing in this copy was missing' for 0.

### rough-7: serious. **Done.**

Where: First visit on a new phone or a new computer, on a slow connection, by somebody who has used Bullpen for months

- Steps: Open Bullpen on a device that has never had it, while the account takes six seconds or more to answer. Do what the page asks.
- What happens: It greets you as a stranger: 'Get ready for banking interviews, five minutes at a time. ... What should the name plate say?' Nothing says that it is still looking for your work. If you go through it, the new answers replace your settings on every device: 'Summer analyst, energy' became 'Summer analyst', the energy questions are off, and 'I know some of it' became 'New to this'. If you only wait or only type a name, your own first screen appears when the account answers.
- What should happen: 'Looking for your work', and nothing of mine written over.
- Why: src/ui/Shell.tsx:37 shows the welcome whenever 'since' is missing, without asking store.isJoined. src/today/Welcome.tsx:23 then writes name, target, start, also, since and plate as new values.
- A way to fix it: Inside Claude, until the account has answered, show 'Looking for your work' with a 'Start new' link after ten seconds. When the account does answer with a 'since', drop what the welcome wrote.

### rough-8: serious. **Done.** Stories merge field by field (with old stories and backup Undo covered), and D1 added `mergeDayTalks()` in `src/firms/data.ts` and `src/firms/Person.tsx` so split same-day notes and ticked questions merge into one conversation.

Where: Stories (Interviews, Open your stories), and notes about a person, on a phone without a connection

- Steps: On the phone without a connection write 'What you did' and 'How it ended' in a story. On the laptop change only the title of the same story. Bring the phone back online.
- What happens: Both parts are empty on the phone and are nowhere in the account. Nothing says that something was replaced. The notes about a person do survive, as a second talk under 'Earlier talks', but the Notes box they were typed into is empty.
- What should happen: The title from the laptop and the text from the phone.
- Why: A story is kept as one cell on a shelf (src/firms/stories.ts:6, src/core/store.ts:411-412 put and patch write all of it), so the newest change to any part replaces every part.
- A way to fix it: One cell for each part of a story, the way a firm already has one for each field.

### rough-9: serious. **Done.**

Where: Preferences, Save a copy

- Steps: Build half a model and do a practice interview. Save a copy. Load it into another account (or open the file and search for the answer you gave).
- What happens: Neither the formulas nor the conversation is in the file. In the new account: 'Your copy is back.', the model says '2 of 4' but the six cells of step 1, which counts as done, are blank, and so is what was typed in step 2 ('9 to fill in'), and the report says 'The conversation is not on this device. It may have been deleted, or it was held on another device that has not finished saving.' Start over tells you to rely on this file: 'Save a copy first if you might want it back.'
- What should happen: Everything is in the copy, or the page says what is not.
- Why: src/core/store.ts:321 dump() holds only this.docs. The big things (lists/books, lists/tapes) are left out.
- A way to fix it: Put the big things in the file too and write them back in restore(). In the same account the sheets only survive because of rough-10, so do both together.

### rough-10: serious. **Done.**

Where: Preferences, Start over

- Steps: Do a practice interview and half a model, then Preferences, Start over, 'Erase everything'.
- What happens: The dialog says 'This erases every answer, model, story and date, here and in your account. It cannot be undone.' and then 'Everything is gone. Welcome back.' The account still holds the sheet (lists/books/acct-days) and the whole conversation with every word I said (lists/tapes/iv...).
- What should happen: What it says.
- Why: src/core/store.ts:312-317 startOver() and :216 forgetBefore() only go through this.docs.
- A way to fix it: Delete every entry of the lists/ drawers in the account and in the browser's 'big' store as part of startOver(), and on other devices when they hear of it.

### rough-11: serious. **Done.**

Where: Two tabs of the public web page (or of claude.ai when its storage is not reachable)

- Steps: Open the page in two tabs. Write a story in the first tab, then another one in the second. Open the page again.
- What happens: Both tabs say 'Saved on this device'. The story of the first tab is gone.
- What should happen: Both stories.
- Why: src/core/store.ts:228-234 flushDisk() and :93 save() write a whole document from the memory of the tab, without reading what another tab has put there.
- A way to fix it: In save() read the kept document, merge it with ours (merge() is there already) and write it in one transaction. Better still, tell the other tabs over a BroadcastChannel.

### rough-12: serious. **Done.**

Where: The line at the bottom and Preferences, in a browser that keeps nothing (storage blocked by a setting, and some private windows)

- Steps: Open the page where the browser refuses storage and there is no account. Add a firm. Reload.
- What happens: The bar says 'Saved on this device' and Preferences says 'Your work is saved on this device.' After the reload the firm is gone. When the account refuses too, the bar says 'Not saved to your account yet' and Preferences still says 'Your work is saved on this device and in your Claude account, where only you can see it.'
- What should happen: 'This browser does not let Bullpen keep anything. Save a copy before you leave.'
- Why: src/core/store.ts:81 'catch { return memoryDisk(); }' says nothing to anybody. src/settings/Preferences.tsx:63-66 looks at whether there is an account and not at whether saving works.
- A way to fix it: Remember that the memory disk is in use, make that a state of its own for the bar, and let Preferences say what the bar says.

### rough-13: serious. **Done.**

Where: Preferences, Load a copy, with a file from somebody else (or from an old account)

- Steps: Alex, with 60 answers, loads a copy that belongs to Robin.
- What happens: 'Your copy is back.' The name plate says Robin, there are 480 answers, Robin's private story stands among Alex's, and the first screen went from 'about 5 of 12' to 'about 7 of 12'. It asked nothing and there is no Undo.
- What should happen: 'This copy is from Robin, January 9, 480 answers. Add it to yours?' and a way back.
- Why: src/settings/Preferences.tsx:21-24 restore() starts at once.
- A way to fix it: Read the file first and ask with the name, the date and the number of answers in it. Keep what was there before in memory, for an Undo in the same message.

### rough-14: serious. **Done.**

Where: Any text that is changed after the clock of the computer was wrong

- Steps: Set the clock of the computer three days ahead and change School in Preferences and the next step of a firm. Set the clock right and change both again. Reload.
- What happens: The page shows the new text and the bar says 'Saved', but the account keeps the old one, and after the reload the old text is back. It goes on like that until the wrong date has passed. One day ahead is fine.
- What should happen: What I typed last.
- Why: src/core/store.ts:147-148 write() stamps with tick(), and absorb() (:209-210) refuses to learn from a time more than a day ahead, so the new cell is older than the one it replaces.
- A way to fix it: In write() give each cell at least the time of the cell that it replaces plus 1.

### rough-15: worth fixing. **Done.**

Where: Any firm, 'What happens next', the box 'On' (laptop, date typed with the keyboard)

- Steps: Open a firm without a next step, type one ('Write to them'), click into 'On' and type 02/10/2027.
- What happens: At the first digit of the year the month and the day jump back to 'mm/dd', and the box ends as 'mm/dd/2027'. A date cannot be typed there at all. The account has kept 0002-02-10, and the list of firms shows the step without a date. The calendar button and the Today, Tomorrow and Monday buttons work.
- What should happen: The date that I type.
- Why: src/firms/Firm.tsx:78 saves at every key. src/firms/data.ts:66 day() turns a date like 0002-02-10 into '', and that empty value goes back into the box.
- A way to fix it: Keep what is typed in the box itself, and save only a day that is isDay() and later than 2000. The other date boxes already keep their own value.

### rough-16: worth fixing. **Done.**

Where: The whole app, after the connection to the account has broken once

- Steps: Open the page without a connection to the account (or let the account report 'unavailable' in the middle), bring the connection back, answer four questions, wait 30 minutes.
- What happens: 0 of 4 answers reach the account. The bar says 'Not saved to your account yet' until the page is loaded again; then everything arrives. (When only the writes are refused, all four arrive within a minute.) If the browser also keeps nothing, the work is lost.
- What should happen: It tries again by itself.
- Why: src/core/store.ts:278 lost() sets db to null and nobody calls join() again, although the note on the state 'stuck' says that it will be tried again.
- A way to fix it: Keep db and uid in lost() and join again after 5, 10, 20 ... 60 seconds, and at once on 'online' and when the page is looked at again.

### rough-17: worth fixing. **Done.**

Where: The whole app, when the account neither answers nor refuses

- Steps: Let one write never come back, go on working for an hour. Or open the page while the account never answers.
- What happens: One write that hangs: the bar says 'Saving' for an hour and the changes to that firm never reach the account, not even after typing again, while other firms do. Never an answer at the start: the bar says 'Ready' for as long as the page is open and nothing goes to the account.
- What should happen: After a while it counts as failed, says so and tries again.
- Why: src/core/store.ts:289 leaves out everything that is inFlight, and there is no time limit on a write (:295) or on the state 'joining' (:256).
- A way to fix it: Give up on a write after 20 seconds, treat it like a refused one, and show 'Not saved to your account yet' when joining takes longer than that.

### rough-18: worth fixing. **Done.**

Where: First screen, on the day of an interview

- Steps: First round at 10:00 AM Central and a call with another firm at 4:00 PM, both today. Look at the first screen at noon and in the evening.
- What happens: 'First round with Grackle & Pine is today.' at 12:05 PM and still at 8:05 PM. The call at 4:00 PM is not mentioned all day. The Firms page knows better: 'Earlier today.' and 'How did it go?'
- What should happen: What is still ahead: the call at 4:00 PM.
- Why: src/core/app.ts:98-101 nextDate() looks at the day only and not at the time.
- A way to fix it: Leave out what began more than its length ago (src/firms/data.ts:212 isOver() already knows the time zone and the length). If nothing else is ahead, say 'How did it go?'

### rough-19: worth fixing. **Done.** Stop and Ask now have distinct keys and Stop uses `type="button"`, so clicking Stop aborts once, restores the question, and does not resubmit.

Where: 'Ask about this' under an answered question, the Stop button

- Steps: Answer a question, press 'Where did I go wrong?', press Stop while the dots are there.
- What happens: The question is asked again at once. The dots and Stop stay. A second Stop does the same again. Each one uses up the person's own Claude plan.
- What should happen: It stops, and my question is back in the box.
- Why: src/practice/AskAbout.tsx:60. Stop and Ask are the same button for Preact. It becomes a submit button, with the question put back in the box, before the browser has finished the click, so the click sends the form.
- A way to fix it: Give the two buttons different keys, and Stop type="button".

### rough-20: worth fixing. **Done.** Long text boxes warn when the character limit is reached.

Where: Notes about a person, 'Why this firm', the parts of a story, an answer in an interview

- Steps: Paste a long text, for example the transcript of a call, into Notes.
- What happens: The end is cut off and nothing says so. Notes: 15,012 characters pasted, 12,000 kept. Why this firm: 4,008 and 3,000. A part of a story: 3,504 and 2,400 (it says only 'Longer than 90 seconds'). An interview answer: 9,000 and 6,000.
- What should happen: 'Only the first 12,000 characters fit.' or room for all of it.
- Why: maxLength on the boxes: src/firms/Person.tsx:53 (12,000), src/interview/StoriesScreen.tsx:186 (2,400), src/firms/Prep.tsx:130 (3,000), src/ui/controls.tsx:121 (6,000 when nothing else is given).
- A way to fix it: In TextArea, when a paste is longer than what is left, say under the box how much was kept.

### rough-21: worth fixing. **Done.** Committing a cell starts writing both the model and the sheet immediately.

Where: Spreadsheet models, page loaded again

- Steps: Type four formulas into a model and reload within three seconds of the first.
- What happens: All four are gone (three times out of three, each time I ran it). Closing the tab at the same moment loses nothing.
- What should happen: They are there. Everything else in the app is saved after a tenth of a second.
- Why: src/models/Desk.tsx:36 'const WAIT = 3000' and :46-49. The save that starts on pagehide is cut off by the reload.
- A way to fix it: Save to this device half a second after a change, and leave the three seconds for the account.

### rough-22: worth fixing. **Done.** Imports call out left-out rows and a mix of ambiguous dates with day-first dates.

Where: Firms, Bring in a list

- Steps: Paste a list with the days first: 13/02/2027, 02/03/2027, 31/12/2026. Or a list in which one row has one piece too many, for example a semicolon inside a note.
- What happens: 13/02/2027 is read as Feb 13 and 02/03/2027 in the same column as Feb 3. A row with one piece too many is not brought in at all: '1 firm is new.' and, further down, 'Line 2 has one piece too many. That usually means a comma inside a name, with no quotation marks around the name.' It does not say that the firm is left out, and the list has no commas.
- What should happen: One way of reading for the whole column, and 'Line 2 (Alder Row Partners) was left out'.
- Why: src/firms/when.ts:14 decides for each date on its own (days first only when the first number is above 12). src/firms/lists.ts:127 leaves the row out.
- A way to fix it: If any date in the column has a first number above 12 and none has a second one above 12, read the whole column days first. Begin the note with the firm and 'was left out', and name the separator that was found.

### rough-23: small. **Done.** Leaving the page dismisses its dialogs.

Where: Every form (Add someone, Add a date, Add a firm) and the menu, phone and laptop, the Back button or the swipe

- Steps: Open a firm, press Add someone, type a name, go Back.
- What happens: The page behind the form changes to the list of firms and the form stays open on top of it. Nothing is lost, but a second Back goes further away while the form still stands there.
- What should happen: Back closes the form.
- Why: src/ui/dialogs.tsx:13 openDialog() does not listen to a change of address.
- A way to fix it: When the address changes while a dialog is open, close the dialog. Better: a dialog adds a step to the history, so that Back only closes it.

### rough-24: small. **Done.** The story question has a Stop button and a 30-second timeout.

Where: Stories, 'Ask Claude what is missing'

- Steps: Press it while Claude never answers.
- What happens: The button stays busy for 30 minutes and more, with no Stop and no word. Only leaving the page helps. The practice interview does say so after a while and goes on.
- What should happen: After about half a minute 'Claude is taking too long. Try again.'
- Why: src/interview/StoriesScreen.tsx:144 waits without a limit.
- A way to fix it: The time limit that the interview has, or a Stop button.

### rough-25: small. **Done.** A lost camera or microphone ends the recording indicator and reports the interruption.

Where: Practice with a camera, camera taken away while recording (unplugged, the lid closed, another app takes it)

- Steps: Start with the camera, show the first question, take the camera away.
- What happens: The picture is black, the yellow 'Recording' stays and the clock goes on. Nothing says that there is no recording any more.
- What should happen: 'The camera stopped. Your answer goes on without it.'
- Why: src/interview/CameraScreen.tsx:60-68: nobody listens for 'ended' on the tracks.
- A way to fix it: On 'ended' stop the recording, keep what there is and use the words that are there for 'no camera'.

### rough-26: small. **Done.** The microphone reports startup and retains unfinished words if listening stops.

Where: Practice interview, 'Answer out loud'

- Steps: Speak an answer and take the microphone away in the middle of a sentence. Or press 'Answer out loud' when the microphone never answers.
- What happens: Cut off: the words that were already on the page but not settled vanish ('That got me into accounting and then'), and nothing says that listening has stopped. No answer: pressing the button does nothing that can be seen, for 20 seconds and more. A refused or a broken microphone is explained well.
- What should happen: Keep every word that was on the page, and say 'The microphone stopped.'
- Why: src/core/voice.ts:91 empties the guess when the state becomes 'idle', whoever ended it, and says nothing. In :62-68 nothing is shown between the press and the first answer of the microphone.
- A way to fix it: When listening ends without 'stop', keep the last words and say so. Show 'Waiting for the microphone' at once.

### rough-27: small. **Done.**

Where: Spreadsheet models, a very large sheet

- Steps: Fill 8,500 cells of a model (copy a block, paste it down).
- What happens: The sheet is larger than 256 KB, the account refuses it every time, and the bar says 'Saved'. It is only on this computer.
- What should happen: 'This sheet is too large for your account. It is only on this computer.'
- Why: src/core/store.ts:361 catches every error and forgets it.
- A way to fix it: Count unsent big things in the state of the bar, so that it says 'Not saved to your account yet'.

## Ninety days of practice in fast motion

What already worked well: Sessions keep their time. What is planned is 85 to 113% of what the button says for 5, 10 and 20 minutes, and answering took about 1.05 times the label on average, for quick and for slow people (the plan learns their pace). Coming back after three weeks is gentle. 37 to 47 of 39 to 49 questions are due that day, and the session is still five minutes, with about a quarter of it new. The number fell by 0.1 to 0.2 only, and nothing on the page scolds. The number is calm and fair within a topic. In 3,300 sessions with every answer right it never fell once, and for people who come daily it moves by at most 0.6 of 12 from one day to the next. No question came twice in one session (0 of 7,004 sessions), and two questions in a row on the same topic are rare. A strong student who says 'I have been studying' gets a good mix (about 24% warm-ups, 38% interview level, 38% hard follow-ups on days 61 to 90) and goes from about 9.1 to 10.9 of 12. Progress has the right words for somebody who only did one small topic ('Your answers are all on a few topics so far. An interview goes wider than that.'). Findings 1 and 11 are about the places that do not use them.

### months-1: serious. **Done.** Estimate requires 20 counted answers, three primary topics and over 15% weighted coverage. Topics share influence on the starting estimate.

Where: #today and #progress, laptop

- Steps: Welcome, 'I know some of it'. Every day for 90 days: Practice, 'Practice accounting', 5 minutes, nothing else. Then open Today and Progress.
- What happens: After 350 answers, all on accounting, Today says 'If the interview were today, you would get about 8 of 12.' Progress asks 'Would you pass?' and answers 'More likely than not.' and 'about 7 times in 10'. The same page lists Equity and enterprise value, What moves enterprise value, Comparable companies, Choosing a valuation method and Free cash flow as 'Asked in almost every interview, and new to you', and enterprise value, valuation, discounted cash flow, mergers and buyouts under 'Not tried yet'. It adds that getting all five solid 'would take you from 8.1 to about 8.5'. In 8 lives the claim is 5.5 to 6.2 on day 7, 6.0 to 7.4 on day 30 and 7.2 to 8.6 on day 90. Accounting is only 26% of the number: 5.6 of the 8.1 comes from topics without a single answer. For those, 'an interview question would go right' rose from 3.8 to 6.1 times in 10 through accounting alone. The same happens to somebody who does only buyouts for three weeks (correctly told nothing) and then two mixed warm-ups with 2 to 5 questions on other topics: at once 'about 6 or 7 of 12' in 5 of 6 lives.
- What should happen: Not to be told that I would pass an interview on five topics I have never opened. 'Your answers are all on accounting so far. An interview goes wider than that.'
- Why: src/core/mastery.ts 107-112: the average over all topics is taken over skills, so 13 accounting skills lift every other topic. 188: 'known' asks only for 20 answers and 15% of the weight, and accounting alone is 26%.
- A way to fix it: Take the overall average over topics instead of skills, and pull it towards the start by the number of topics tried. Call the number known only once the answers cover at least three topics (or 40% of the weight). Until then show the sentence Progress already has.

### months-2: serious. **Done.** Due drills advance when the easier answer went right and has over a 75% predicted chance. See the 90-day comparison in the H2 report.

Where: #today, the five-minute warm-up, laptop

- Steps: Welcome, 'I know some of it' (or 'New to this'). Do the five-minute warm-up once a day for 30 days. Then open any topic page and look at the ticks.
- What happens: Five minutes a day is almost only the easiest level, however good the answers are. Average person, 8 lives: warm-up level 98 to 100% of the questions in week 1, 95 to 100% in week 2, 80 to 100% on days 15 to 30 (96% or more in 6 of 8 lives), 64 to 88% on days 31 to 60. The first interview-level question came on day 35, 14, 30, 12, 34, 6, 37 and 34. A hard follow-up never came in 90 days, in any life. It is not my model: somebody who gets 98 to 99% of these right still gets 91% warm-ups on days 2 to 30 ('I know some of it') or 98% ('New to this'). On the real topic pages after 30 days that person has ticks on 66 of 264 warm-ups, 10 of 367 interview-level drills and 0 of 265 hard follow-ups; the average one 59, 3 and 0. Meanwhile the page says about 7 of 12, and Working capital reads 'Strong. You would get an interview-level question right about 8 times in 10' above a list in which no interview-level drill was ever asked. On day 30, 45 of the 52 topics called Solid or Strong (8 lives together) had never been asked above a warm-up. With an interview in 21 days, 4 of 8 lives never saw one interview-level question. At 10 minutes a day it is 64 to 75% warm-ups, at 20 minutes 45 to 52% (days 2 to 30, 'I know some of it').
- What should happen: After a week of right answers the questions get harder, and nothing is called Strong at interview level before one interview-level question was asked.
- Why: src/core/planner.ts 101-107. A five-minute session has 4 or 5 places: one easy, about half for what is due (at the same level again), one new topic (level 1). The list 'weak', where the next level waits, gets 5 to 13% of the questions.
- A way to fix it: When a drill comes back because it is due, its level is likely to go right (over 75%) and the next level was never asked, ask the next level in its place; and let the easier level rest once the harder one has gone right. Tried on a copy with the change of finding 3: first interview-level question on day 4 to 9 in all 8 lives, 71 to 82% warm-ups on days 15 to 30, the first hard follow-up on day 12 to 59, still 78 to 84% right, still 51 to 56 of 56 topics met. With the interview in 21 days, all 8 lives meet interview level (day 4 to 13). Keeping one place free for level 2 instead goes further (38 to 51% on days 15 to 30) but costs new topics: 25 to 54 of 56 in 90 days.

### months-3: worth fixing. **Done.** A review uses local calendar days turning at 4 a.m.

Where: #session, any device

- Steps: Miss a question. Come back every day and get it right, each time a minute earlier than the day before.
- What happens: The same question comes back every single day. Missed once and right ever after, it is asked on days 1, 2, 4, 11 and 30 if every session starts a minute later than the last. If every session starts a minute earlier, it is asked on every day from 1 to 18, then on 20, 26 and 43. I saw the same on the real topic page ('1 question due again.'): days 1, 2, 4 and 11 against every day from 1 to 11. With evenings and mornings in turn: 1, 2, 3, 6, 14, 36. In an ordinary life: d:ev.moves/before-and-after:1 in five-1 was missed on day 2 and right on days 3, 4, 5 and 6, because the gaps were 23.97, 23.97, 23.99 and 24.03 hours. Per life, up to 4 questions (five minutes a day) and 10 to 24 questions (two hours a day) came on four or more days in a row.
- What should happen: Right on two or three different days, and the question rests for a while. Whether I sit down at 6:00 or 5:59 should not matter.
- Why: src/core/memory.ts 25 and 27: days = (at - c.at) / DAY, and under 1.0 it counts as 'again on the same day', which gives almost nothing for a right answer.
- A way to fix it: Count calendar days in the person's own time, with the day ending at 4 in the morning as in src/core/time.ts today(). On a copy the longest run of days with the same question fell from 3 to 7 down to 2 to 6 (five minutes a day) and from 3 to 6 down to 2 to 3 (strong).

### months-4: worth fixing. **Done.** The date on Today opens Firms, with a date editor for unassigned interviews.

Where: #today, #firms and every other page, laptop

- Steps: Welcome: give a date under 'Your next interview, if you have one'. Finish the welcome. Then try to change the date, or take it away, because the interview has moved.
- What happens: There is no way to do it. Today says 'Interview is in 14 days.' as plain text. No button for it on Today, Interviews, Settings or Progress. Firms says 'Interview on Tuesday, Jan 26. Which firm is it with?' with one button, 'Say which'. Only after typing the name of a firm does a page open on which the date can be changed. Until then the app plans for the wrong day: the last days before it bring no new topics, and the wrong day is announced as the interview.
- What should happen: Press the date and change it.
- Why: src/today/Today.tsx 39 (text only), src/firms/Firms.tsx 49 (a date without a firm only offers 'Say which').
- A way to fix it: Make the sentence on Today a button that opens the form for the date, and put 'Change the date' next to 'Say which' on Firms.

### months-5: worth fixing. **Done.** An interview today gets a direct button. The lesson and the longer task wait.

Where: #today and #firms on the day of the interview, laptop

- Steps: Give an interview date, with or without a firm, and open the app on that day.
- What happens: The app has a page for this day. It opens under Firms once the date has a firm, and says 'Nothing new to learn today. Read this page once, warm up if you like, and go.' Today does not lead there. It says 'Interview with Grackle & Pine is today.' as plain text, and below it, as on any other day: 'What would raise it most: deferred taxes and losses.', a new lesson of 6 minutes and a spreadsheet model of 12 minutes (second life: a lesson of 9 minutes and a deal of 35). The day after, nothing on Today mentions that there was an interview.
- What should happen: The first page takes me to the page for the day, and does not hand me new material two hours before.
- Why: src/today/Today.tsx 39, 42 and 57-63: nothing there looks at whether the interview is today. src/firms/Firms.tsx 25-26 opens the page for the day only from Firms.
- A way to fix it: On the day, make 'Interview with ... is today' the main button and lead to that page (or to 'Say which' if there is no firm), and leave out 'What would raise it most', the lesson and the longer thing. The day after, ask how it went.

### months-6: worth fixing. **Done.** Automatic choices say At your level or Keeping it fresh.

Where: #session, the line above the question, any device

- Steps: Do the ordinary warm-up from the first page as a strong student on day 30, or as anybody on day 90.
- What happens: Questions that the app chose say 'You picked this'. In the real session: 2 of 9 (strong, day 30), 1 of 3 (five minutes a day, day 90), 23 of the first 24 (everything done, day 90). In the simulation it is 21 to 44% of all warm-up questions for the strong student, 25 to 30% for 15 minutes a day on days 31 to 90, 14 to 25% for five minutes a day on days 61 to 90, and 24 to 35% for somebody who crams.
- What should happen: The true reason, such as 'Keeping it fresh'. 'You picked this' only when I picked the topic.
- Why: src/core/planner.ts 77, 78 and 107 use the reason 'pick' for whatever is neither shaky nor due; 16 gives it the words. src/practice/Session.tsx 62 shows them.
- A way to fix it: Give these a reason of their own ('At your level' on 77 and 78, 'Keeping it fresh' on 107), and keep 'pick' for sessions with o.only.

### months-7: worth fixing. **Done.** Untried high-frequency skills have extra weight when an interview is scheduled. Time still limits coverage.

Where: Welcome and #today, laptop

- Steps: Welcome: an interview in 21 days, tick 'I am interviewing with energy groups. Add oil and gas.', 'I know some of it'. Five minutes a day until the evening before.
- What happens: Oil and gas hardly comes. Of 105 to 122 questions in the three weeks, 11, 24, 13, 9, 5, 9, 16 and 8 were on it (8 to 20%), all of them warm-ups in 7 of 8 lives, on 2 to 5 of the 9 skills. Net asset value, which its own topic page calls 'Asked in almost every interview', never came in 6 of 8 lives, and the evening before the first page says 'What would raise it most: net asset value.' With 45 days it is 20 to 45 of about 235 questions, and net asset value never came in 4 of 8. (Percentages and quick multiplying, both 'asked often', never came in 8 of 8 lives of 21 days.)
- What should happen: If I say that I interview with energy groups, the main energy topics come up at least once before the day.
- Why: src/core/planner.ts 50: the ticked topic only makes the pool wider. 62: the days left only lower the share of new topics (0.1 in the last week, 0 in the last two days). Nothing looks ahead to what has never been asked, though 30 says 'more practice of what is asked most'.
- A way to fix it: With a date set, let every skill asked in almost every interview, the ticked topic included, come at least once before the last two days: put those that were never asked first in the list of new ones, and lower 'fresh' only when there are none left.

### months-8: worth fixing. **Done.** Today only suggests gains from skills that the planner can open.

Where: #today, laptop

- Steps: Do what the first page offers, the warm-up, every day, and compare 'What would raise it most: ...' with the topics it brings.
- What happens: The page names one topic and the button next to it brings others. The topic named was in the next session on 33% of the days (five minutes), 29% (15 minutes on weekdays), 15% (strong), 25% (weak), 27% (weak, 20 minutes). It came within a week on 71, 62, 45, 40 and 32%. The longest time it was named without coming once, per life: five minutes 13, 16, 6, 10, 6, 21, 10 and 9 days; strong 19 to 31 days; weak 11 to 49 days. Example: weak-1 on day 30 reads 'What would raise it most: free cash flow', and the warm-up is income statement, working capital, enterprise value and one more topic.
- What should happen: The yellow button works on the thing the page has just told me matters most.
- Why: src/today/Today.tsx 42 takes the largest gain from readiness(). The plan (src/core/planner.ts 104-107) never sees it, and for weak people it refuses the topic because the ones before it are shaky (57).
- A way to fix it: Give the largest gain that is open one place in every session, and name on the first page only a topic that the planner would allow.

### months-9: worth fixing. **Done.** The initial assessment loses half its weight after 30 answers.

Where: Welcome and every page with the number

- Steps: Compare two people with the same answers who pressed different buttons on 'Where are you starting from?'.
- What happens: Welcome says 'This only sets the first few questions. After that, your answers decide.' That is not so. The same 145 answers (five-1, day 30) read as 6.0 of 12 and 'On a good day.' for 'New to this', 6.8 for 'I know some of it', and 7.6 and 'It could go either way.' for 'I have been studying'. 167 answers (five-2, day 30) give 6.3, 6.9 and 7.8 and three different verdicts. After 409 answers it is still 7.8, 8.3 and 8.8. After 338 mostly wrong ones, 4.5 'Not yet.' against 5.5 'On a good day.' It also decides what is asked: a student with 99% right gets 98% warm-ups on days 2 to 30 after 'New to this' and 74% after 'I have been studying', and stands at 7.0 to 7.5 against 8.9 to 9.4 of 12 on day 30.
- What should happen: After a month of answers it does not matter which button I pressed on the first day. A modest student is not held back.
- Why: src/core/mastery.ts 61, 103, 109 and 110: the start is the base for every topic for good, and the limits of each topic (base - 1.5 to base + 2.4) move with it.
- A way to fix it: Let the start count as a few answers' worth and fade as real ones come in (for example, half its weight after 30 answers), or say on the welcome page that it matters. Let it be changed in Settings.

### months-10: worth fixing. **Done.** The last two days prioritize misses and existing cards.

Where: #today, the last evening before the interview

- Steps: Start eight days before the interview, two hours a day, and look at the questions of the last day.
- What happens: Half of what comes on the last day was never seen before: 47 to 56% of the 70 to 92 questions, 52% on average over 8 lives. At the same time the misses are left lying: of the 13 to 26 questions that were missed and not got right since, only 4 to 10 came back that day. With five minutes a day it is 42% (interview in 21 days) and 41% (in 45 days), and of up to 11 open misses 0 to 2 came back. Two days before it is about the same (49, 48 and 36%).
- What should happen: The day before, the app goes over what I know and what I missed. Nothing I have never seen.
- Why: src/core/planner.ts 62: with two days or less, 'fresh' is 0, but that only keeps out new topics. Questions never asked on topics that were met before come through the list 'weak' (77, 78).
- A way to fix it: With two days or less: open misses first, then what is due, and leave out what has no card yet as long as there is anything else.

### months-11: worth fixing. **Done.** The estimate explains the minimum number of answers and topic breadth.

Where: #today and the end of every session, laptop

- Steps: Every day for 90 days practice only one small topic, such as buyouts or mental math.
- What happens: Today says 'You are on your way. After a couple more sessions this page will tell you how an interview would go.' for ever, and each session ends with 'A few more sessions and I can tell you how an interview would go.' After 368 to 407 answers on buyouts the number is still not there, in 8 of 8 lives, and after 445 to 482 answers on mental math neither. More of the same will never bring it. Progress says it right: 'Your answers are all on a few topics so far.'
- What should happen: The first page says what is missing: a mixed warm-up.
- Why: src/today/Today.tsx 41 and src/practice/Session.tsx 105 show the same sentence for 'too few answers' and for 'too few topics' (src/core/mastery.ts 188).
- A way to fix it: From 20 answers on, use the sentence of src/progress/Progress.tsx: 'Your answers are all on a few topics so far. A mixed warm-up would let this page say how an interview would go.'

### months-12: worth fixing. **Done.** Foundational skills rank by how many others build on them.

Where: The end of the first session, and the lesson on the first page

- Steps: Welcome, 'I know some of it' or 'New to this'. Get most of the first questions wrong. Look at 'A good place to start'.
- What happens: It sends beginners to a side topic. First visit, all 7 missed, among them working capital, enterprise value and free cash flow: 'The Fed raised rates. Why did the price of a car wash fall?' Second visit, 5 of 6 missed, among them the income statement, enterprise value and discounting: 'Forty calls, one buyer. What happens in between?', on how a company is sold. In 2,000 first sessions with half of the answers wrong, 'New to this' got 'How a company is sold' in 29% (one other skill builds on it), more often than the income statement (24%, 27 build on it) or the balance sheet (23%, 46 build on it). A missed skill that more of the others stand on was passed over in 48%, 53% and 37% of the sessions (new, some, ready).
- What should happen: The first lesson is the one that the most other things need: the statements, or enterprise value.
- Why: src/practice/Session.tsx 93 sorts by how many skills come before it (depth), then by how often it is asked. A skill that nothing builds on, with nothing before it, wins. src/core/planner.ts 159-162 (the lesson on the first page) does not look at it either.
- A way to fix it: Sort the missed skills by how many others build on them, then by how often they are asked. That is one more small table next to depth().

### months-13: worth fixing. **Done.** Three consecutive misses rest a card for four days in mixed practice.

Where: #session, any device

- Steps: Keep getting one question wrong and come back every day.
- What happens: It comes back every single day, for ever: 30 days out of 30 if it is always missed. In the lives of the weak student: d:ev.bridge/why-cash:1 on 12 days running (3 right), and at 20 minutes a day d:ev.bridge/to-price:2 on 22 days running (4 right) and d:ev.bridge/walk-buy-company-with-debt:3 on 19 days running (3 right), 31 times in all. Neither the session nor its end offers anything else: no lesson, no easier version, no rest. The last of these is a hard follow-up, for somebody who gets about a third of everything right.
- What should happen: After the third miss the app changes something: the lesson, or the level below, and a few days of peace.
- Why: src/core/planner.ts 69 brings back whatever is due, however often it has failed, and a missed question is due again by the next day. src/core/memory.ts 36 counts the failures (lapses), and nothing uses the count.
- A way to fix it: After three misses in a row, take the level below (or, at warm-up level, show the lesson at the end of the session) and leave the question alone for four or five days.

### months-14: worth fixing. **Done.** Eight attempts at each prerequisite open the next skill even after misses.

Where: #today, the warm-up, for a weak student

- Steps: Welcome, 'New to this'. Five minutes a day for 90 days with a bit under half of the answers right.
- What happens: Many topics never come, and no page says so. In 90 days 22 to 35 of the 56 skills were never asked, among them 3 to 7 of the 11 that are 'Asked in almost every interview': Choosing a valuation method in 8 of 8 lives, Comparable companies in 7, WACC and Accretion and dilution in 6. With 20 minutes a day (about 1,080 questions) 7 to 18 skills were still never asked, IRR and MOIC in 8 of 8 lives.
- What should happen: Before an interview in three months I meet every main question at least once, however I am doing.
- Why: src/core/planner.ts 57: a skill opens only when every skill before it was tried and stands above 0.42, however long somebody has tried.
- A way to fix it: Open a skill also after enough answers on the ones before it (say 8 on each), whatever the score.

### months-15: worth fixing. **Done.** When due and new cards run out, other reviews compete on relevance and recall.

Where: #today, the warm-up, once everything has been asked

- Steps: Welcome, 'I have been studying'. An hour a day with nearly everything right. After 36 days nothing unseen is left. Go on.
- What happens: From then on mostly the easiest questions come back. The last of the 1,309 questions was new on day 35 or 36. The share of warm-up level goes from about 24% (days 15 to 30) to 52 to 54% (days 31 to 60) and 82 to 84% (days 61 to 90), with 100% right and the same questions up to 13 times in 30 days. Only about 740 different ones of the 1,309 come up in those 2,400. On day 90 an expert is asked what a beginner is asked. The same with only mental math, five minutes a day: all 109 questions seen by day 43 to 51, and 36 to 71% warm-ups on days 61 to 90.
- What should happen: When I know everything, the hard follow-ups stay in turn, not the warm-ups.
- Why: src/core/planner.ts 70 and 107: when nothing is due, the plan is filled from the list 'easy', which is sorted by the highest chance of a right answer.
- A way to fix it: Fill it from everything that is not due, sorted by weight x fit x (1 - chance to recall). Tried on a copy: 26 to 27% warm-ups, 43 to 45% interview level and 28 to 31% hard follow-ups on days 31 to 90, and all 1,309 stay in turn.

### months-16: small. **Not changed.** Keep the first unopened project in sequence for now. An unfinished project still comes first.

Where: #today, the last row

- Steps: Open the first page every day without opening the model or the deal in the last row.
- What happens: For ninety days the last row offers the same two things: the model 'Working capital from days' on 53 days and the deal 'Four-cent bolts' on 37 days. For everybody: strong, weak, average.
- What should happen: Now and then another one, or one that fits what I did today.
- Why: src/today/Today.tsx 82-101: nextListed() and nextModel() give the first one that was not opened, and only the coin between model and deal changes from day to day.
- A way to fix it: If one has been shown on five days and not opened, show the next one, or choose the model by the topic that would raise the number most.

### months-17: small. **Done.** Hall questions prefer unseen material and stay fixed for the day.

Where: #today, the question in the hall

- Steps: Open the first page every day and answer the question in the hall.
- What happens: 'There will be another tomorrow', but it has no memory. 70 to 80 different ones in 90 days, and some come back at once: 'What is EBITDA, and why do bankers use it?' on days 2 and 5, 'Revenue is $500m. Cash costs are $380m...' on days 6 and 9, 'Tell me about a time you were under real pressure.' on days 54, 58 and 65.
- What should happen: Not the same one twice in a week while there are hundreds of others.
- Why: src/today/Hallway.tsx 21-24 draws from all questions with a seed made of the day, and never looks at what was asked before.
- A way to fix it: Leave out whatever has a card in mind.cards, or was asked in the last 30 days.

### months-18: small. **Done.** Skill days and progress use the same local cutoff as reviews.

Where: Topic pages and Progress, any device

- Steps: Practice one topic in one evening, everything right, once from 19:15 to 20:20 and once from 21:15 to 22:25 (Houston time).
- What happens: The early evening ends with 'Solid', the late one with 'Strong', after the same answers. 'Strong' is meant to need two different days. The app counts days for this in UTC, so in Houston the day changes at 22:00 (23:00 in summer). Two topics, two lives each: 4 of 4 'Solid' and 4 of 4 'Strong'. Everything done across 22:00 is also taken as better learned than it is, and fades more slowly in the number.
- What should happen: One evening is one day, until 4 in the morning, as everywhere else in the app.
- Why: src/core/mastery.ts 138: Math.floor((a.at - 4 * 3_600_000) / DAY) is in UTC. src/core/time.ts today() and src/core/store.ts 452 use local time.
- A way to fix it: Use dayOf(a.at - 4 * HOUR) from src/core/time.ts there. The same helper serves finding 3.

## Somebody who knows Excel well builds the models

What already worked well: It feels like Excel under the fingers: pointing, F4, fill right, Ctrl with arrows, copy, cut and paste, pointing across sheets and undo all did what my hands expected. 62 ways to type a number or a formula gave what Excel gives. The grey box that puts the formula of a cell into words and numbers ("Accounts payable ÷ Revenue × 365, 54.1 ÷ 743.0 × 365 = 27"). A reference to the wrong row can be read there at once. Any right way of writing a formula is accepted, and a cell that is off only because of another one is not counted against you and names the cell to mend. The Excel file is the model as it is on the screen, with live formulas, blue inputs and frozen panes. When the time of a test is up nothing is taken away: the word being typed stays, and one can hand in or finish without the clock.

### sheet-1: serious. **Done.**

Where: Models > Against the clock > the three tests "from an empty page" (DCF, buyout, net asset value), Model sheet, laptop

- Steps: Models > A DCF from an empty page > Start > tab Model. Click C20, type 1, Tab, 2, Tab, 3, Tab. Also: click any empty cell under row 15 and press Tab.
- What happens: The 1 goes to C20. The 2 lands in C6, which is the answer cell WACC (it shows 2.0%), and the 3 in C7, the answer for free cash flow. From A17, C23, D23 and E30, Tab always goes to C6, and Shift+Tab goes to C14. While I built my model this way, my formula for D23 ended up in the WACC cell without a word. The same jump happens in all three tests (C17 to C6, C16 to C6).
- What should happen: Tab goes one cell to the right, D20 and then E20. That is how everybody types a row in Excel.
- Why: src/sheet/ui/state.ts 238, unlocked(): when a sheet has fixed cells, Tab goes to the next cell in `wanted`, wherever the cursor is, and to the first of them when there is none further on. src/models/Test.tsx 61 gives it the answer cells.
- A way to fix it: Jump only when the active cell is itself one of the wanted cells or a fixed one. From every other cell go one to the right (or left).

### sheet-2: serious. **Done.**

Where: The marks after "Hand it in" in the tests with your own layout (I did the DCF), laptop

- Steps: Models > A DCF from an empty page. Build it in rows of your own under row 16, everything right, but leave out the $ in the discount factor: =1/(1+C6)^D26, filled right. Hand it in. Then the same with one wrong sign (=D20-D21+D19-D22+D24 for the free cash flow), and with 25% typed into the tax line.
- What happens: The marks talk about cells of the finished model that mean something else, or nothing, on the sheet of the person. Missing $: 70 of 100, "Enterprise value, growing forever comes to 2,871.1. The finished model has =C44, which gives 1,818.2. Some of what goes into it is off as well." C44 is empty on my sheet, and the discount factor is not mentioned anywhere. One wrong sign: 30 of 100, "The finished model reads Unlevered free cash flow, 2027E (D31) here, and yours reads EBIT, 2027E (D25)". My D25 is the free cash flow line, and it says so in column A. My D31 is empty. Typed 25%: "Unlevered free cash flow in 2027 (C7) is right only while the inputs stay as they are. It reads EBIT, 2027E (D25) and should read Unlevered free cash flow, 2027E (D31). The two hold the same number today." That is wrong as well: the cause is the 25% in D21.
- What should happen: After "Build the model underneath them any way you like" the marks should only speak of cells that both sheets share, or say in words where to look. The person has made one mistake and wants to know in which row it is.
- Why: src/sheet/engine/grade.ts: Pair.known() takes any address where the finished model has something as the same cell, so feeds(), fed() and causes() mix up the two layouts. The sentences come from whatIsWrong() (its last lines), mark() ("The finished model has ...") and flex() (kind "wrong cell").
- A way to fix it: For the tests with a free layout tell Pair which cells are shared (the Inputs sheet and the answer cells) and let known() say no to all others, so that own cells are looked through. Leave out "The finished model has =C44" there and give the number only. Better still: find the first own row whose numbers leave the ones of the finished model, "Discount factor is right in 2027 and off from 2028 on".

### sheet-3: serious. **Done.**

Where: Every model after "Check this step", laptop, mouse

- Steps: Models > Working capital from days > first step. Fill in row 10 against revenue instead of cost (=C19/C13*365), Check this step. Click some other cell, for example E13. Now double click the red C10 to put it right. Or: drag from C10 to D10.
- What happens: The first click selects C10, and its red note opens above the sheet and pushes all rows down by 22 pixels (C10 goes from y 397 to 419). So the second click of the double click lands on C9, and the cell above opens for typing, with its right formula in it. Dragging from C10 to D10 selects C9:D10. A click with two pixels of movement also selects C9:C10. What is typed, filled or deleted next hits the row above as well.
- What should happen: The cell under the mouse stays under the mouse.
- Why: src/sheet/ui/Sheet.tsx, the line `marks.length > 0 && <div class="sh-line">{pen}</div>`: the band has one line of height when it is empty and grows with the note.
- A way to fix it: Give the band a fixed height (two lines, longer notes scroll or lie over the sheet), or lay the whole note over the first rows without moving them.

### sheet-4: worth fixing. **Done.**

Where: Check this step in the step by step models, laptop

- Steps: Models > The paper LBO on a sheet > first step. Type every assumption into the formulas: =C17*(1+9%), =C17*25%, =C18*8, =C19*55%, fill right, Check this step.
- What happens: Green ticks everywhere, "All 14 are right." and "Revenue, 2027E is right." The next step opens. Nobody says that growth, margin, multiple and debt are typed inside the formulas. The same in Working capital, step 2, with =42*E13/365.
- What should happen: The app knows better: in a test it says "has 25% typed inside its formula. Put it in a cell of its own ... and point at that". It should say so where people learn it.
- Why: src/sheet/engine/grade.ts, mark(): `if (right) return done('right', ...)` looks at the number only. src/models/work.ts, checkStep(), uses mark() alone. typedInside() and flex() are only used by handIn().
- A way to fix it: In mark(): when the number is right, typedInside() finds a number, and the finished model reads a cell with that number which theirs does not, give the verdict "typed" with "The number is right, and 9% is typed inside. Point at C7 instead."

### sheet-5: worth fixing. **Done.** Finished models offer **Try other numbers**, opening an unsaved copy where only blue inputs can be changed (leaving formulas, score, time, and saved copy untouched) with **Back to my sheet**. Locked-cell messages drop "for the test" and stay on screen across Enter until the next key.

Where: All models step by step and all tests, laptop

- Steps: Finish The paper LBO on a sheet. Click C7 (growth, blue), type 20%. Or: A DCF from an empty page, sheet Inputs, C24 (growth forever), type 4%, before handing in and again after "Keep working on it".
- What happens: "C7 is fixed and cannot be changed." The inputs never move: not while building, not with "Keep working on it", not when the model is finished ("This sheet is here to read. Nothing in it can be changed."). The note is gone as soon as Enter is pressed, so somebody who types 70 and Enter quickly sees only that nothing happened. Delete says "E8:G10 is fixed for the test" in a model that is no test.
- What should happen: The end of the DCF tells people to say "At the end I move the WACC and the growth rate to see whether the price goes the right way", and the app says elsewhere that blue "tells people they can type over it". Then it should work here, at least when the model is done.
- Why: src/content/models/kit.ts 35 and 50 lock everything that is not asked for. src/sheet/ui/state.ts 377 has the message, and src/sheet/engine/editor.ts 406 the other one.
- A way to fix it: When a model is finished, unlock the blue inputs in a copy ("Try other numbers", with a way back). In the tests let the inputs be changed and put them back before the marks. And leave the message up for a few seconds after Enter.

### sheet-6: worth fixing. **Done.**

Where: Check this step, a formula without $ that was filled right, laptop

- Steps: The paper LBO, step 1: D17 =C17*(1+C7), fill right to H17, Check this step. Step 2: D24 =D17*C11, fill right, check. Working capital, step 2: the same with a reference that slides.
- What happens: Step 1: "Revenue, 2028E comes to 385.0, which is not right yet. That is Revenue, 2027E (D17), one column to the left." E17 does not point at a column to the left, it reads the empty D7. Step 2: "The finished model reads Depreciation, share of revenue (C11) here, and yours does not", while the grey box right beside it says "Revenue × Depreciation, share of revenue, 423.5 × 0 = 0". No message names the $ or F4. One hint of step 1 does ("The margin stays still with $ signs"), but about another row, and none of step 2.
- What should happen: "E17 reads D7, which is empty. Put a $ on C7 (F4) before you fill right."
- Why: src/sheet/engine/grade.ts, whatIsWrong(): the test "That is ..., one column to the left" comes before the cells are compared, and a cell that is empty and in the row of a missing one is not recognized.
- A way to fix it: Before all other tests: if theirs reads a cell in the same row (or column) as a missing one, as far away as the cell is from the first one of its row, say that the reference slid and name the $ and F4.

### sheet-7: worth fixing. **Done.**

Where: Typing in any cell, laptop

- Steps: Working capital, first step. Click C9, type =D18/D14* and press Enter too early. The app says "The formula stops after the *. Something has to come after it." Type 365 and Enter.
- What happens: The last sign is selected, so the 365 replaces it: the cell becomes =D18/D14365, which is a real cell address and shows #DIV/0!. =E10*E14/ and then 365 becomes =E10*E14365 and shows a dash, with no error at all.
- What should happen: The caret behind the *, so that what is missing can be typed.
- Why: src/sheet/ui/state.ts 458 selects from trouble.from to trouble.to. src/sheet/engine/formula.ts 108 gives the last sign as the place of the trouble.
- A way to fix it: For this message put the caret at the end of the formula and only underline the sign.

### sheet-8: worth fixing. **Done.** (Keyboard focus is restored on desktop when resuming a model; restoring the last open sheet and cell on two-sheet models is deferred.)

Where: Coming back to a model, laptop, keyboard

- Steps: Begin a model, go back to the models (X), press Carry on. Do not touch the mouse: press the arrow down, type =.
- What happens: The frame is around the cell and the bottom line says Ready, but nothing happens. The keys go to the page, because the focus is on MAIN. Ctrl+D and Ctrl+R go to the browser as well (a bookmark, a reload). One click into the sheet mends it. After "Start with the first step" and "Next step" it is right.
- What should happen: The keyboard works at once, as after "Start with the first step". A model of two sheets should also come back on the sheet where one was; it opens on Inputs, A1.
- Why: src/models/Lab.tsx 50, Fix.tsx 43 and Test.tsx 39 give the focus to the sheet only from the start button.
- A way to fix it: On a laptop call control.focus() when a model opens that was already begun. Keep the open sheet and cell with the rest.

### sheet-9: worth fixing. **Done.** The sheet and its model record now start saving in the same turn as the edit. See `rough-21`.

Where: Any model, laptop, closing or reloading the page

- Steps: Begin Working capital, type three formulas in C8, C9 and C10, and reload the page (or close the tab) within three seconds after the last Enter.
- What happens: All three are gone, "6 to fill in" again. After 0.3, 1.5 and 2.5 seconds everything since the last save is lost, after 3.5 seconds nothing. Leaving with the X keeps everything. Nothing on the model page says whether it is saved.
- What should happen: What was put down with Enter is still there. With fast fingers three seconds are three to five formulas.
- Why: src/models/Desk.tsx 36 (WAIT = 3000) and 48 to 50: its pagehide handler runs after the one of the store (src/core/app.ts 122 and 123), so the store has already written when the book arrives.
- A way to fix it: Write to the device after every change (or after 300 ms) and wait with the account only. Or register the handlers of the desk so that they run before the flush, and flush again after them.

### sheet-10: worth fixing. **Done.**

Where: The three tests "from an empty page", laptop

- Steps: Models > A DCF from an empty page > Start > Model. Type Revenue in A20 and EBIT in A21, notice that EBITDA is missing between them. Right click A21 > Insert a row above, or Shift+Space and Ctrl+Shift+=. Also in row 42, far below everything, and Delete the row.
- What happens: "Part of this sheet is fixed for the test, so its rows and columns have to stay where they are." Nowhere on the sheet can a row be inserted or deleted. What is left is to cut everything and paste it one row lower.
- What should happen: Rows can be inserted and deleted below the last fixed row. The task says "Build the model underneath them any way you like".
- Why: src/sheet/engine/editor.ts 236: it refuses as soon as the sheet has any fixed cell.
- A way to fix it: Refuse only when the place is above or inside the fixed rows (columns: to the left of or inside them).

### sheet-11: worth fixing. **Done.** The side panel is 320 pixels wide on a 1280-pixel laptop.

Where: Every model with years, laptop with 1280 pixels

- Steps: Open Working capital from days or The paper LBO on a sheet at 1280 by 800.
- What happens: The last year is behind the panel: 2029E is cut in half (Working capital), 2031E is out of sight (the LBO, the DCF test). The panel cannot be folded or made narrower, and the menu at the top right has nothing for it. Column A is 353 pixels wide and its longest text needs 302; 315 and 257 in the LBO. When one walks to the last year with the arrow keys, a sliver of the first year stays beside the units, so that the row Revenue reads "$m 0" and EBITDA "$m 5".
- What should happen: All years in sight, or at least whole columns.
- Why: src/sheet/engine/write.ts 316: the width is the number of letters in the longest label, and letters are narrower than the digits it is counted in.
- A way to fix it: Take about 0.85 of the number of letters (or measure the text), and make the panel 40 pixels narrower or let it be folded.

### sheet-12: worth fixing. **Done.**

Where: Somebody else's mistakes > The balance sheet does not balance, laptop, Ctrl and `

- Steps: Open the task, press Ctrl+` to see the formulas, as Excel people do to find a formula that does not belong in its row.
- What happens: All columns become twice as wide, column A as well, and the row names are no longer held still. Two and a half years fit on the screen, and after one step to the right the names of the rows are gone. The task says "Read across each row and ask which year does not belong", which is not possible then.
- What should happen: The names stay, and the years share the rest of the width.
- Why: src/sheet/ui/shape.ts 53: `wide ? 2 : 1` for every column. src/sheet/ui/GridView.tsx 48 and 49 then let go of the frozen columns, because they take more than 55% of the width.
- A way to fix it: Do not widen columns that hold only words (or the frozen ones) in this view.

### sheet-13: worth fixing. **Done.**

Where: Check this step, a cell that shows an error, laptop

- Steps: The paper LBO, first step: type =C5/C99 in D17, Check this step. Or Working capital: =C19/C15*365 in C10, one row off.
- What happens: "Revenue, 2027E comes to #DIV/0!, which is not right yet. It shows #DIV/0!." No reason. The grey box makes it worse: it calls the empty C5 "What the interviewer tells you, 2026A" and the empty C99, far below the model, "Growth, every year", and shows "0 ÷ 0".
- What should happen: "It divides by C99, which is empty." The app has this sentence in its source already, for the tests ("What Dana would circle").
- Why: src/sheet/engine/grade.ts, whatIsWrong(): `if (isErr(got)) return` comes first. The reasons are in whyError(), src/sheet/engine/review.ts 160. The names of empty cells come from labelOf(), src/sheet/engine/trace.ts 106.
- A way to fix it: Use whyError() there. In the grey box write "C99, which is empty" for a cell with nothing in it.

### sheet-14: small. **Done.**

Where: The paper LBO, last step, laptop

- Steps: C35 =C34/C21, and for the IRR in C36 one of the usual mistakes: =C35/5, =C35^(1/5) without the minus 1, =(C34/C21)^(1/4)-1. Check this step.
- What happens: "IRR comes to 26.8%, which is not right yet." Nothing else, for all three.
- What should happen: A word about what is off, as for nearly every other cell: it takes five years, and the 1 has to come off.
- Why: src/sheet/engine/grade.ts, whatIsWrong(): the last line returns nothing when more than two cells are missing.
- A way to fix it: Let a model bring its own sentences for a few well known wrong numbers of a cell, or say "Look at the hint" there.

### sheet-15: small. **Done.**

Where: Selecting past the right edge of the sheet, laptop, mouse

- Steps: Working capital: press the mouse on E13, drag it a few pixels past the right edge of the sheet (to reach 2029E, which is cut off there) and hold still.
- What happens: It runs away with 16 columns a second right at the edge, and 32 a second 90 pixels further out. After a quarter of a second the selection is E13:M13, five columns past the model. Going back inside does not help, because the sheet has scrolled.
- What should happen: Close to the edge a few columns a second, faster further out, as in Excel. I am fairly sure about Excel, and I did not measure it there.
- Why: src/sheet/ui/GridView.tsx 128: one step every 60 ms from the first pixel on.
- A way to fix it: Wait 250 ms at first, and make the pause between steps depend on the distance to the edge.

### sheet-16: small. **Done.**

Where: Marks in the cells, laptop and phone

- Steps: The paper LBO, step 2: depreciation wrong, taxes right. Check this step and look at the taxes.
- What happens: A red ½ in each cell of the taxes, and a red note that says "Taxes, 2027E has the right formula. The number is off only because Depreciation, 2027E (D24) is wrong. You keep the points." The same red ½ stands for a typed number that gets half the points.
- What should happen: A sign that does not say half when nothing is lost.
- Why: src/models/work.ts 13: LOOKS gives carried and typed the same look.
- A way to fix it: A sign of its own for "carried", for example a grey arrow, and no red for the note.

### sheet-17: small. **Done.**

Where: Models, the list

- Steps: Build Working capital from days to the end without a hint, but check once or twice with mistakes in it. Then build the paper LBO and press "A hint" on the way.
- What happens: Working capital says "Done with help", although its own last page said "34 of 34 cells done by you". The LBO, with a hint, says "Done".
- What should happen: "Done" for both, or words that fit what happened.
- Why: src/models/Models.tsx 61: "Done with help" for every score below PASS (0.8), and labScore() in src/models/work.ts gives half for a cell that was wrong when it was checked.
- A way to fix it: "Done" always, and "Done, some cells shown" only when `shown` is not empty.

### sheet-18: small. **Done.**

Where: Moving with the keyboard, laptop

- Steps: Working capital, click C13, press End and then the arrow to the right.
- What happens: It moves one cell, to D13. End alone does nothing and the bottom line does not show it.
- What should happen: In Excel End and then an arrow jumps to the end of the block (G13), as Ctrl with the arrow does. I am sure about that.
- Why: No command for it in src/sheet/ui/commands.ts.
- A way to fix it: End starts a mode for one key ("End mode" in the bottom line), and the next arrow does what Ctrl with that arrow does.

### sheet-19: small. **Done.**

Where: Models > Learn the keys > quick keys, laptop

- Steps: When it asks "Select the block of numbers you are in", press Ctrl+Shift+8.
- What happens: Wrong, with the words: "You pressed Ctrl Shift 8, which is “the block of numbers around the cell”." That is what was asked.
- What should happen: Right. In Excel both keys select it.
- Why: src/keys/quick.ts 22 names select-all almost like select-block (src/sheet/ui/commands.ts 97 and 98), and heard() only takes the keys of the one command.
- A way to fix it: Let heard() take select-block for select-all.

### sheet-20: small. **Done.**

Where: Typing a formula with an x for times, laptop

- Steps: Type =2x3 and Enter in C8. Press the offer "Make it =2*x3".
- What happens: The cell shows 0, because X3 is an empty cell far to the right.
- What should happen: Make it =2*3.
- Why: src/sheet/engine/formula.ts 100: it puts a * between the number and what follows, and x3 reads as a cell.
- A way to fix it: When the piece after a number is x and digits, offer the * in place of the x.

### sheet-21: small. **Done.**

Where: Filling in cells with the key bar, iPhone size

- Steps: Models > Sources and uses > first step. Tap C17, use the bar: =, tap C5, *, tap C6, then the blue button Next.
- What happens: The formula goes in and C18 is selected, but the bar with the signs closes. One has to tap C18 again before anything can be typed.
- What should happen: After "Next" the bar stays, ready for the next formula.
- Why: src/sheet/ui/Sheet.tsx 299: after settle() and nextMissing() nothing begins typing again.
- A way to fix it: After Next begin typing in the new cell, so that the bar stays open.

### sheet-22: small. **Done.**

Where: Ctrl+1, laptop, keyboard

- Steps: Select a cell, press Ctrl+1, then the arrow down.
- What happens: The window opens with the focus on its X. The arrows do nothing, and Enter closes it again.
- What should happen: The focus on the first choice, as in Excel, so that a look can be chosen without the mouse.
- Why: src/ui/Dialog.tsx 34: showModal() gives the focus to the first button, which is the X.
- A way to fix it: Give the focus to the chosen look when the window opens.

## A laptop without a mouse

What already worked well: All text passes 4.5:1 in light and dark, on every page and before and after every kind of question, except one placeholder. Ticks, crosses and words stand beside the colors almost everywhere. The spreadsheet speaks: "C8, Days of sales in receivables, 2025A, empty, to fill in", and after F9 it goes to the wrong cell and says why. Typing, Tab, Enter and F9 feel like Excel. Multiple choice and number questions need no mouse: letters, arrows and Enter work, the ring is clear, and the reasons are there in words. Search, dialogs and menus take the focus, close on Escape one at a time and give the focus back. "Start over" asks first and puts the keyboard on "Cancel". Every page has its own title, one main heading and no nameless button; charts have sentences ("Line chart. In the bank: from $51.9m to $112.5m"), and the numbers of the puzzle are called "Pumps, Q1: 177".

### keys-1: serious. **Done.**

Where: Any question of a session or a drill after it is checked: "Ask about this". Laptop, with mouse or keyboard

- Steps: Open the app as a stranger. Type a name, Enter, Enter, Tab, Tab, Enter ("I know some of it"). On question 1 press B, then Enter. Press "Ask about this", click into the box "Ask anything about this one", type "Why not revenue?" and press Enter. The same in a drill: Practice, "Working capital", "Days and the cash cycle" (interview level), "Show me", "Ask about this".
- What happens: The page jumps to the next question: "1 of 7" becomes "2 of 7" (in the drill "1 of 3" becomes "2 of 3"). Claude is not asked (0 calls), the words are gone, and there is no way back to that question. Shift+Enter does the same. Only the button "Ask" works. Besides, "Ask about this" does not put the cursor into the box: the focus is nowhere, so somebody who types at once types into nothing, and their Enter goes on as well.
- What should happen: Enter sends the question, as in every chat, or at least makes a new line. The cursor is in the box when it opens.
- Why: src/ui/task/TaskView.tsx:60 takes every Enter unless a <button> has the focus; src/ui/hooks.ts:72 holds back only single letters while somebody types; src/ui/controls.tsx:121-132 (TextArea) sends on Ctrl+Enter only; src/practice/AskAbout.tsx:59 and 73 (no autoFocus)
- A way to fix it: In TaskView leave Enter alone when the key was pressed in a textarea, summary, a, select or button, as src/learn/LessonPage.tsx:59 and src/deals/DealPage.tsx:55 already do. In the ask box send on Enter, new line on Shift+Enter, and autoFocus.

### keys-2: serious. **Done.**

Where: Deals, "Four-cent bolts": "What goes on the first page" and "The number you say out loud". Keyboard

- Steps: Deals, Enter on "Pick up the phone", Enter on "Ask for the statements", Enter on "Show me", Enter on "Go on", and now Enter once more without having touched anything. With motion switched on: Enter brings each line of the talk, and the very next Enter after the last line does it.
- What happens: The decision is taken: "You picked none of them.", "Amparo’s trust −5". It cannot be taken back, the menu has only "Start over" and "All deals". At "The number you say out loud" one Enter settles on the dials as they stood ("Settle on this").
- What should happen: While nothing is picked or moved, Enter does nothing, or it puts the keyboard on the first choice.
- Why: src/deals/DealPage.tsx:57-58 (Enter clicks the button that goes on, also when that button is "Go with none of them" or "Settle on this")
- A way to fix it: Leave out that click while a choice or a setting is open and nothing has been picked or moved.

### keys-3: serious. **Done.**

Where: Every ordering question ("In which order do you say these?"). Keyboard

- Steps: Practice, "Net asset value", drill "A NAV, step by step" (warm-up; or any question that asks for an order). Tab to "Move down: ...", press Enter, and press Enter again to move the line one further.
- What happens: The first Enter moves the line and the focus falls to nowhere. The second Enter hands the answer in: "Some of these swap places.", every line marked. A third one goes to the next question. With Space the second press scrolls the page instead. To move a line three places one has to find the button again three times.
- What should happen: The keyboard stays on the button of the line that moved, so that pressing it again moves the line again.
- Why: src/ui/task/arrange.tsx:15 and 51-52 (the line is put elsewhere or its button is switched off, and the focus is lost), then src/ui/task/TaskView.tsx:61 takes the next Enter as "check"
- A way to fix it: After a move give the focus back to the same button of the moved line, or to its other button when it has reached the end.

### keys-4: serious. **Done.**

Where: Every step-by-step model. Keyboard only

- Steps: Models, "Working capital from days", "Start with the first step". Type =C17/C13*365, Tab, =D17/D13*365, Enter; the same for rows 18 and 19 over row 14; F9.
- What happens: "All 6 are right." and a button "Next step" beside the sheet. Enter goes down a cell, Tab goes from cell to cell (tried 40 times), Escape and F9 do nothing. "Next step", "A hint" and "Fill in the next cell for me" cannot be reached. The only way out is Shift+F6, and nothing on this page says so: it stands in the list "Keys", at the end of the "..." menu above the sheet, which itself takes F6 to reach. A screen reader is not told the task of the step either, only "C8, Days of sales in receivables, 2025A, empty, to fill in". The missions of "The keyboard" begin the same way.
- What should happen: F9 goes on when the step is right, or the page says how to leave the sheet.
- Why: src/models/Lab.tsx:47 ("Next step" has no key, "Check this step" has F9); src/sheet/ui/Sheet.tsx:127 (Shift+F6 leaves the sheet, said only in src/sheet/ui/windows.tsx:131)
- A way to fix it: Give "Next step" the key F9 too and print it on the button. While the keyboard is in the sheet show one line, "Shift+F6 leaves the sheet", and tie it and the task of the step to the grid with aria-describedby.

### keys-5: worth fixing. **Done.**

Where: Everywhere, with a Windows contrast theme (forced colors), light and dark

- Steps: Turn on a contrast theme (in the test: page.emulateMedia({ forcedColors: "active" })). Warm up. At a multiple choice question press C. At a sorting question press an answer. In Preferences turn a switch. Open "All sheets" at the bottom left and press the down arrow.
- What happens: Nothing changes on the screen, 0 pixels. The picked choice, the picked answer of a sorting question, a switch that is on, the chosen "5 min" and the menu line with the keyboard on it look like all the others. After a sorting question is checked the right answer is not shown at all. On Progress the line and the band of the chart are gone, and its labels are pale lavender on white.
- What should happen: One can see what one has picked and where the keyboard is.
- Why: There is no rule for forced-colors anywhere in src. These states are only backgrounds, and the browser takes backgrounds away: src/ui/task/task.css (.sort-bin, .choice), src/ui/controls.css (chips, .switch-track, 605-609 .menu-item)
- A way to fix it: One block @media (forced-colors: active): outline 3px solid Highlight for everything picked, checked or "on" and for .menu-item:focus-visible, a border for the knob of a switch, and stroke and fill CanvasText in charts.

### keys-6: worth fixing. **Done.**

Where: Every sorting question ("Does it count?", "Sort the list"). Keyboard

- Steps: Practice, "Working capital", drill "Does it count?" (warm-up). Press Tab through the list.
- What happens: One cannot see where the keyboard is. The first button of every line shows nothing when it has the focus (0 pixels change), the others only a line of 2 pixels at their left edge. Every button is a stop of its own: 15 for 5 lines, 21 for 7. They are announced as radio buttons, but the arrow keys do nothing.
- What should happen: A ring all around, as on every other button; arrows within a line.
- Why: src/ui/task/task.css:464-470 (.sort-bins has overflow: hidden, which cuts off a ring that stands 2 pixels outside); src/ui/task/arrange.tsx:117-119 (role radio without arrow keys)
- A way to fix it: A negative outline-offset on .sort-bin, white on the blue one. Arrow keys with one Tab stop for each line, or plain buttons with aria-pressed.

### keys-7: worth fixing. **Done.**

Where: Every question that asks "How sure are you?", browser enlarged to 300% or 400% on a laptop

- Steps: Set the window to 320x256, which is 1280 wide at 400% (or 427x267, 300%). Open the app with a week of answers, "Warm up, 5 min".
- What happens: The bar at the top and the one at the bottom ("How sure are you?", A guess, Think so, Sure, Hint, Show me) stay where they are and leave 59 of 256 pixels, two lines (at 300% 70 of 267). When a question opens not one word of it can be read, only its topic. Question, table and answers have to be pulled through that slit, and the field or the button that Tab reaches lies half under the bar. At 200% all is well.
- What should happen: The bar at the bottom moves with the page when the window is this low.
- Why: src/ui/task/task.css:722-732 (.task-foot is sticky in every window narrower than 640 pixels, however low it is)
- A way to fix it: @media (max-width: 639px) and (min-height: 480px) for that rule.

### keys-8: worth fixing. **Done.**

Where: After a checked question: "How it works" (folded after a right answer), "Every line, explained" and the questions that follow. Keyboard

- Steps: As a stranger answer question 1 right (D, Enter). Tab to "How it works", press Enter. Or: Practice, "Working capital", "Customers take longer to pay" (interview level), "Show me", Tab to "Every line, explained", Enter.
- What happens: Instead of opening, the next question comes: "1 of 7" becomes "2 of 7", and the explanation is out of reach. Space opens it.
- What should happen: Enter opens what has the focus.
- Why: src/ui/task/TaskView.tsx:60 (only a <button> is left alone; these are <summary>)
- A way to fix it: The same change as in keys-1.

### keys-9: worth fixing. **Done.**

Where: Sorting questions after the check

- Steps: Practice, "Working capital", drill "Does it count?" (warm-up). Answer something wrong and check it, or press "Show me".
- What happens: Which answer would have been right is told only by a pale green background (1.14:1 against white, 1.3:1 in the dark) and green letters. With three answers, and always after "Show me", there is no other sign. A screen reader gets "Preferred stock, Leave it out, checked, Wrong. Paid before the common shareholders." and never hears which one was right.
- What should happen: The right answer has a tick or a word, too.
- Why: src/ui/task/arrange.tsx:119 (the classes good and bad are the only difference)
- A way to fix it: Put the small tick of the pen into the right button and hidden words behind it ("right answer").

### keys-10: worth fixing. **Done.** Escape leaves a field first. Press it again and the same drill level offers to carry on with the draft.

Where: Sessions, drills and lessons: the Escape key

- Steps: Practice, "Working capital", "Days and the cash cycle" (interview level). Finish question 1. In question 2 type 36 and 44 into the fields and press Escape.
- What happens: One is on the topic page at once. There is no "Carry on": the same drill begins at "1 of 3", and the numbers are gone. In a lesson, Escape in the number box beside a dial, which is that box’s own "cancel", leaves the lesson. The daily session keeps its place ("Carry on, 7 left").
- What should happen: Escape in a field leaves the field, as it cancels typing in the app’s own sheets. A drill keeps its place as a session does.
- Why: src/practice/Session.tsx:38, src/learn/LessonPage.tsx:57, src/ui/controls.tsx:159 (the key is not kept to the box)
- A way to fix it: When the key comes from a field, only blur the field. Keep the place of a drill as well.

### keys-11: worth fixing. **Done.**

Where: Every question, with a screen reader

- Steps: Warm up with a week of answers and listen (here: the accessibility tree and what gets the focus, not a real screen reader).
- What happens: Nothing reads the question when it opens. At a number question the cursor is in a field called only "Days its cash is tied up", which is not tied to the question. At the other kinds the focus goes to a plain box without role or name before the question is in it. No question page has a heading, so one cannot jump to it. The verdict is a status that appears with its words already in it, at the moment when the focus moves to "Next", and "Next" is not tied to it, so it may be lost.
- What should happen: One hears the question, and after the check whether it was right.
- Why: src/practice/Session.tsx:39 (focus on the box), src/ui/task/TaskView.tsx:64 (focus to #next 60 ms after the verdict is drawn), the question is a <p>
- A way to fix it: Make the question a heading with an id and give it the focus, or tie it to the first field with aria-describedby. Tie "Next" to the verdict (#v-...) the same way.

### keys-12: worth fixing. **Done.**

Where: Moments when the keyboard is left with nothing

- Steps: (a) "Say it" questions: Tab to "Compare with a good answer", Enter. (b) The last question of any session or drill: Enter on "Finish". (c) A question with several hints: Enter on "Another hint" until there is none left. (d) Welcome: Enter in "The seat you want".
- What happens: Each time the focus is nowhere (document.body) and a screen reader says nothing: not the good answer one asked for, not "1 of 8 right.", not the hint, not "Where are you starting from?". In (c) the next Enter can hand the answer in.
- What should happen: The focus goes to the first new thing, and that is read.
- Why: src/ui/task/talk.tsx:58, src/practice/Session.tsx:104 (the h1 of the end), src/ui/task/TaskView.tsx:81, src/today/Welcome.tsx:29-44: the button that had the focus is taken away
- A way to fix it: A tabIndex={-1} and a focus on the new heading, or on the first new part.

### keys-13: worth fixing. **Done.**

Where: Statement questions ("Customers take longer to pay" and the like). Keyboard

- Steps: Practice, "Working capital", "Customers take longer to pay" (interview level). Leave lines blank that do not change, as the page allows, and go on with Enter.
- What happens: Enter goes round the blank lines for ever: Revenue, Deferred revenue, Revenue, Deferred revenue (6 times). It never reaches "How sure are you?". The page says "A line you leave blank counts as no change." Tab does get there.
- What should happen: After the last line Enter goes to the buttons that check, as in the other number questions.
- Why: src/ui/Statement.tsx:40 (nextCell goes to the next empty field and starts again at the top, so onLast is only called when none is empty)
- A way to fix it: Go only to fields further down. After the last one call onLast.

### keys-14: worth fixing. **Done.**

Where: Focus that cannot be seen, or hardly

- Steps: Press Tab on (a) the welcome, step 2; (b) Interviews; (c) Preferences, "Load a copy"; (d) any menu, for example "All sheets" and then the arrows.
- What happens: (a) The ring of the fields and of the box "I am interviewing with energy groups" is the blue of the page (rgb 31,51,255 on the same), and the ticked box loses its edge. (b) The ring of the chosen "10 min" and "First round" is yellow on white, 1.2:1. (c) Nothing at all changes, and the next stop is the red "Start over". (d) The line has only a tint of 1.15:1 (dark: 1.10:1).
- What should happen: A ring of at least 3:1 everywhere, as the rest of the app has.
- Why: (a) and (b) src/ui/base.css:105-108 recolors only an element’s own ring, while src/ui/controls.css:306-311 and 408-410 draw it on a neighbor; (c) src/settings/Preferences.tsx:69 (the ring is on the hidden file field); (d) src/ui/controls.css:605-609 (outline: none)
- A way to fix it: Versions of those rules for .on-field; label:has(input:focus-visible) { outline } for "Load a copy"; an outline inside .menu-item:focus-visible.

### keys-15: worth fixing. **Done.**

Where: Welcome, step 1. Keyboard

- Steps: Open the app as a stranger, type a name, Tab to "Next", Enter (or Space).
- What happens: Step 2 opens ("What are you going for?") and the keyboard is on ITS button "Next", behind its three questions. Another Enter skips the seat, the date of the interview and the energy question without having seen them. Enter inside the name field goes right, to the first field.
- What should happen: The keyboard starts at the first question of the new step.
- Why: src/today/Welcome.tsx:35 and 44 (both steps draw the same button, so it stays the same element and keeps the focus)
- A way to fix it: A different key for each step, and autoFocus on its first field.

### keys-16: worth fixing. **Done.** (H1, with rough-7: the first page waits for the account.)

Where: The first seconds on a second device or in a cleared browser

- Steps: Open the app with an account that has a week of answers and a browser that has no copy yet. In the test the account answers after 4 seconds.
- What happens: From about 1.4 to 4.1 seconds a returning person sees the welcome, "What should the name plate say?", as if everything were lost. Even with a fast answer it is there for about 30 ms and takes the focus, so the first Tab goes to "Practice" in the bar at the bottom and it takes 9 Tabs to get to the page. After a reload on the same device all is right.
- What should happen: "Opening" until the account has answered.
- Why: src/ui/Shell.tsx:37 (the welcome is shown whenever there is no "since" yet, also while the store is still being read)
- A way to fix it: Show the welcome only after the account has answered or has failed to.

### keys-17: worth fixing. **Done.**

Where: Models at 200% on a laptop, or in any window about 640x400

- Steps: Set the window to 640x400. Models, "Working capital from days", "Start with the first step", type =C17/C13*365.
- What happens: The cell in use is C8, but the sheet has moved too far: under the frozen rows 1 to 4 comes row 12, and the box one types in floats over row 1, as if one were writing over the title. After Enter it is right again. At 400% (320x256) not one row of the sheet can be seen. At 125%, 150% and on a phone all is well.
- What should happen: Row 8 is in view.
- Why: src/sheet/ui/GridView.tsx:50 and 75: the place is worked out while the panel still covers the sheet. At that height the frozen rows are given up, and when the panel closes they come back and cover the cell
- A way to fix it: Work out the place once more when the number of frozen rows changes.

### keys-18: worth fixing. **Done.**

Where: What is said in red or appears by itself, with a screen reader

- Steps: (a) Today’s puzzle "One of these numbers is wrong": press a number that is fine, then find the wrong one and type a wrong correction. (b) "Hint" at a question. (c) Search (Ctrl+K), type zzzzqq. (d) A matching question: place an answer.
- What happens: (a) "You have the right row: it is off by 10. But this column adds up: ..." and "With that number, the line still does not reach its total. ..." appear on the screen and nothing is announced. After the wrong pick the focus is nowhere, too. (b) The hint, (c) "Nothing is called ..." and the number of results, (d) that the answer was placed and that the next line is now in turn: all silent.
- What should happen: These words are read when they appear.
- Why: src/puzzle/FootView.tsx (the two PenNote), src/ui/task/TaskView.tsx:81, src/ui/task/arrange.tsx:67 (MatchAnswer has no status; OrderAnswer has one)
- A way to fix it: A box with role="status" that is always there and gets the words.

### keys-19: small. **Done.**

Where: Welcome, step 1, on phones up to 371 pixels wide (many Android phones have 360), and at 400%

- Steps: Open the app as a stranger in a window of 360x740, or 320x568.
- What happens: The very first page can be pushed sideways, by 12 pixels at 360 and 52 at 320. At 320 the headline reads "minutes at a tim" and the lines of text and the field are cut off.
- What should happen: The page fits.
- Why: src/lucite/Glass.tsx:75 (the name plate has a fixed width of 340 pixels and makes the whole form as wide)
- A way to fix it: max-inline-size: 100% on .glass, or minmax(0, 1fr) for .welcome-in.

### keys-20: small. **Done.**

Where: Matching questions after the check, and their letters

- Steps: Warm up with a week of answers until a question with lettered answers to place on lines comes up, get one wrong and check it. Before that, press a letter.
- What happens: A wrong line reads "Matched with CIM ... Fairness opinion": neither "wrong" nor "should be" is said. The boxes A to F look like those of a multiple choice question, where the letters are keys. Here they do nothing.
- What should happen: A wrong line says so in words. The letters place the answer.
- Why: src/ui/task/arrange.tsx:67-104
- A way to fix it: Hidden words "Wrong, should be ...", and the letters as keys for the line in turn.

### keys-21: small. **Done.**

Where: Deals after "Check" or "Show me". Keyboard

- Steps: Deals, "Four-cent bolts", Enter up to "The statements arrive", Tab to "Show me", Enter.
- What happens: The keyboard is on "Go on", 550 to 1,900 pixels below the window, and the page does not move there. Nothing on the screen looks as if it had the focus, and one Enter leaves the explanation behind unread.
- What should happen: The verdict comes into view, with the button near it, as in a session.
- Why: src/ui/task/TaskView.tsx:64 (focus with preventScroll, then the verdict is scrolled to with block "nearest")
- A way to fix it: Give the focus to the verdict (tabIndex -1), or scroll the button into view when it is outside.

### keys-22: small. **Done.** (`Slider`, `Missed`, `forms.tsx` field label, and `aria-describedby` for form problems fixed; D1 added skill-specific `aria-label` attributes on the `Lesson` and `Practice` buttons in `src/progress/Progress.tsx` and `src/ui/controls.tsx`.)

Where: Things with the same name, with a screen reader or voice control

- Steps: Lessons with several dials ("Orders doubled. Why is there no money for payday?", step 3); Progress; a firm, "Add a date".
- What happens: Every number box beside a dial is called "Type a value", three in one step. On Progress there are five buttons "Practice", three "Lesson, 9 min", four "The same one again" and four "Another like it". In "Add a date" the field under "With whom" is called "Someone new". The error "Pick a day." is read once, but is not tied to its field.
- What should happen: Names that say which one: "Practice WACC", "Days to be paid, type a value".
- Why: src/ui/controls.tsx:159, src/progress/Missed.tsx:32, src/firms/forms.tsx:58
- A way to fix it: aria-label with the name of the dial, the topic or the question in it.

### keys-23: small. **Done.**

Where: Edges and colors that are too weak

- Steps: Any page with a text field, light and dark; the welcome in the dark; the bar at the top of a session after a right and a wrong answer.
- What happens: The edge of text fields has 1.7:1 on white and 2.2:1 in the dark, and nothing else shows where a field is. "Your first name" in the dark has 2.99:1. In the bar right is green and wrong is gray, equally dark (1.04:1), so for a red-green blind person both are the same; to a screen reader its parts are seven empty list items. All other text passes 4.5:1.
- What should happen: 3:1 for the edge of a field; the bar tells right from wrong by more than the color, or not at all.
- Why: src/ui/tokens.css:16 and 85, 121 (--rule-2); src/today/today.css (.welcome .input is white in the dark too, its placeholder is not made for that); src/practice/practice.css:31-36; src/practice/Session.tsx:45
- A way to fix it: A darker edge for .input only, about #868c9c on white. A gap or a lower bar for wrong ones, and hidden words "right" and "wrong".

### keys-24: small. **Done.** (H4: `src/core/parse.ts`, `src/ui/task/types.ts`, `src/ui/task/answers.tsx`: rejected `x`/`times` suffix on non-multiple/non-plain units, kept Check disabled while any filled number/grid/flow/estimate field cannot be read, and showed `I cannot read that as a number.` under unreadable fields.)

Where: Number fields: something that is not a number

- Steps: In a number question type abc and check. Or type 3,10x for a field in millions.
- What happens: It counts as a wrong answer at once: "I could not read that as a number." There is no second try. "3,10x" becomes $310m without a word.
- What should happen: A slip of the finger is pointed out before it is counted.
- Why: src/core/check.ts:85 and 181
- A way to fix it: Say it under the field and keep the check buttons switched off until it can be read.

### keys-25: small. **Done.**

Where: Practice interview after a typed answer

- Steps: Interviews, "Start the interview", type an answer and send it. When the next question is there, press Space.
- What happens: The button says "Answer out loud" with the key "Space", but the cursor is still in the text box, so Space types a space.
- What should happen: The key on the button works, or it is not shown while the cursor is in the box.
- Why: src/interview/RoomScreen.tsx:161
- A way to fix it: Hide the key while the text box has the focus.

### keys-26: small. Fixed in H5. See the rounding check below.

Where: Deals: the trust of the owner

- Steps: As in keys-2: Enter with nothing picked at "What goes on the first page". Look at the number for trust before and after.
- What happens: The page says "Amparo’s trust −5", and the number goes from 55 to 51.
- What should happen: The numbers agree.
- Why: not found
- A way to fix it: Round the total first and take the difference from the rounded numbers.

**Done.** `effect()` in `src/deals/engine/model.ts` now computes `by = roundTo(s.trust, 0) - roundTo(was, 0)` after updating trust so the displayed delta matches the rounded totals.

## A first week on a phone

What already worked well: Nothing is lost when the app is closed in the middle. 'Carry on, 3 left' opens exactly the question where I stopped, and what I missed comes back the next day with new numbers. The red pen often names the exact mistake: 'You added the cash…', 'You stopped before tax…', 'Right size, wrong direction. Check the sign.', 'You took 6% off once for each year.'. Nearly every way of writing a number is read correctly: 1,200, $1,200, 1.2bn, (45), −45, 12 %, .5, 1 200, even 640+320-20, and 0.076 for 7.6%. In portrait the app's own number pad never covers the field, has +/−, and its Next goes from field to field and then to the buttons. The income statement lesson. It starts from a question I could follow with no finance at all, and it was the first moment in the week when I understood instead of guessing.

### phone-1: serious. **Done.** (Added `scroll-padding-block-end: 250px;` to `.pad-up` in `src/ui/rich.css`.)

Where: Any question with a number field, phone held sideways (844x390, 667x375, 932x430)

- Steps: Open the app as a new person, name, target, New to this. Hold the phone sideways. Go to the first question with a number field (Feb 3: question 3, 'What comes back, worth today') and tap the field. Type 387.
- What happens: The app's number pad comes up over the field. The field is at 170 to 195 px, the pad begins at 163. You type without seeing a digit. Next goes to the second field, and that one is under the pad as well. The only way to read what you typed is to press Hide.
- What should happen: The field stays in sight above the pad, as it does in portrait.
- Why: src/ui/Keypad.tsx:13 scrolls the field to the center of the whole window, and .pad-up in src/ui/rich.css:483 does not say that the lower 250 px are taken.
- A way to fix it: Add scroll-padding-block-end: 250px to .pad-up in src/ui/rich.css. I tried this line in the open page only: the field then sits at 83 to 128 with the pad at 163 (844x390), 76 to 121 with the pad at 148 (667x375), and portrait still works.

### phone-2: worth fixing. **Done.** (`wholeRounding()` in `src/core/check.ts` accepts a whole-number rounding of a one-decimal `$m` answer of at least `$1m` when no decimal point was typed and no trap sits near it.)

Where: Drill 'NPV and IRR of a project', first session, phone (the same on any device)

- Steps: New person on Feb 3, New to this, question 3: '$360m now, $435.6m in two years. We want 6%.' Work it out and round to whole millions: 388 and 28. Check.
- What happens: 388 gets a tick. 28 is struck out and replaced by '$27.7m', with 'Close. One thing to fix.' Afterwards the drill is on the page 'What you got wrong': 'NPV and IRR of a project. Missed today.' Nothing on the page asks for a decimal, before or after. On Jan 12 the same kind of question took 31 for 31.11, and in another one 55 was refused for 55.45.
- What should happen: The working is right, so it is right. Or the field says how exact it wants the number.
- Why: src/core/check.ts:38-43, close(): allowed is the larger of 0.05 and 0.5% of the answer. For 27.68 that is 0.14, and rounding to a whole number is off by 0.32.
- A way to fix it: Say it under the field when it matters ('To one decimal'), or take a whole number when it is the correct rounding of the answer and no named mistake lies on the same number.

### phone-3: worth fixing. **Done.** Part H2: when nothing counts as easy, the first question keeps its own reason.

Where: First question of the daily warm-up

- Steps: New person, first session, miss most of it. Come back the next day and press Warm up. Tried with six new accounts.
- What happens: The first question is headed 'An easy one first', whatever it is. On Jan 14, the day after I had missed its twin: 'A company sells a warehouse for $130m in cash. It is on the books at $40m… Walk me through the three statements.' On Feb 4, after missing everything, the same kind again ($140m, $80m). On another day: walking from equity value up to enterprise value, with a drawn revolver, goodwill, Treasury bills and preferred stock. With the start 'I know some of it': 'Walk me through a merger model.' In the four accounts that I made only to check this, the topic of the easy one had gone wrong the day before every time. Two of the four questions really were simple, two were not.
- What should happen: Either something easy, or no claim that it is easy. Failing 'an easy one' on day two is where I would have put the phone away.
- Why: src/core/planner.ts:101. When nothing counts as easy, it takes the best item from [...weak, ...brandNew] and still gives it the reason 'warm', which reads 'An easy one first' (line 16).
- A way to fix it: Leave out the last argument ('warm') of the second take(), so that the item keeps its own reason.

### phone-4: worth fixing. **Done.** (Moved the `Next` button above the name plate in `src/today/Welcome.tsx` step 0.)

Where: Welcome page, iPhone with the browser's bars showing (390x664) and small iPhones (375x667)

- Steps: Open the app for the first time in a window of 390x664.
- What happens: You see a title, a field for your name and a large glass name plate. The only button, Next, begins at 658 px: a yellow line 6 px high at the bottom edge. In 390x740 and 390x844 it is in sight. The return key of the keyboard also goes on, but nothing says so.
- What should happen: The button that starts everything is on the first screen.
- Why: The name plate stands between the field and the button (src/today/Welcome.tsx:34-35), and .welcome-in has large spaces (src/today/today.css:130).
- A way to fix it: On phones put the button above the name plate, or make the plate about 60 px lower when the window is under 720 px high.

### phone-5: worth fixing. **Done.** (Added `[[...]]` glossary links to rules in `src/drills/dcf/discount.ts` with "net present value (NPV)" spelled out, `src/drills/ev/bridge.ts`, `src/drills/acct/wc.ts`, and `src/drills/acct/cf.ts`.)

Where: Explanations of number and sorting questions, first sessions

- Steps: New person, first session, press Show me on each question and look for dotted (linked) words. Done on Jan 12 and Feb 3.
- What happens: Questions from the question bank link their hard words. The drills link none. Not explained and not linked on the first day: NPV and IRR (never spelled out: 'NPV is above zero exactly when the IRR is above the rate you want'), preferred and noncontrolling interest ('debt + preferred + noncontrolling interest − cash'), enterprise value (how to work it out is shown, what it is is not said), working capital ('the cash that working capital swallowed'), and in the bank questions EBIT, gross margin, operating margin, NDA, exclusivity. On day 2 also PP&E, retained earnings, 'on the books', deductible. Before the first question: DCF and 'energy groups' on the welcome page. The words page has an entry for nearly all of them (Net present value, IRR, Preferred stock, Noncontrolling interest, EBIT, Working capital, NDA), but a beginner has to leave the question and find it.
- What should happen: Tap the word and read what it is, as in the lessons and the question bank.
- Why: Word links written as [[…]]: 754 in src/content/questions, 273 in src/content/lessons, 23 in src/drills, all of those in the startup drills and val/sectors.ts. None in the accounting, enterprise value and discounting drills.
- A way to fix it: Link the first use of a glossary word in the 'How it works' and 'Remember' texts of drills, by hand for the first-session drills or automatically when the text is shown. Write 'net present value (NPV)' once in the NPV drill.

### phone-6: worth fixing. **Done.** (Added `1e6` unit hint for `$m` in `diagnose()` and `estimate()` in `src/core/check.ts`, and formatted large ratios with commas.)

Where: Fields that show '$ … m'

- Steps: New person on Feb 3, question 5: '20,000 customers each pay $120 a year. What is revenue?' Type 2400000. Check. Also in a number drill with the answer $940m: type 940000000.
- What happens: '$2,400,000m' is struck out, '$2.4m' is written next to it, and the note says 'You were 1000000 times too high.' In the number drill there is no note at all, only 'Not this time.' Ten times and a thousand times too big or small are named there, a million times is not.
- What should happen: The person did the sum correctly in dollars. One sentence that the field is already in millions would clear it up for good.
- Why: src/core/check.ts:67-69, the list 'units' in diagnose() stops at 1000. src/core/check.ts:184 writes the factor without commas and without a reason.
- A way to fix it: Add [1e6, 'Right digits. The m already stands for millions, so leave the zeros off.'] to the list, and use the same sentence in estimate() when the answer is a million times too high.

### phone-7: worth fixing. **Done.** (Ignored a second `.` in `src/ui/pad.ts` `press()`, disabled Check on unreadable filled fields in `src/ui/task/types.ts` `ready()`, and showed `I cannot read that as a number.` in `src/ui/task/answers.tsx`.)

Where: Number questions, app's own number pad

- Steps: Tap a number field, type 27, tap the point twice, type 6: the field shows 27..6. Fill the other field and press Check.
- What happens: 'I could not read that as a number.' and it counts as a miss, with the solution shown. There is no way to correct the slip. The same happens with a single '.', a single '-', '(120' and 'minus 120'.
- What should happen: A second point is ignored, as on a calculator. If something cannot be read, the page says so and lets me repair it before it marks.
- Why: src/ui/pad.ts, press(): the last else adds any key, also a second point. src/core/check.ts:85: what cannot be read is marked as wrong.
- A way to fix it: In press(), do nothing when the key is '.' and the number at the cursor already has one. Better as well: do not submit while a filled field cannot be read, show the sentence under it instead.

### phone-8: worth fixing. **Done.** In part H3, with the other changes to `task.css`.

Where: Every question with a hint, below the answer

- Steps: Open a question with a hint and look at the two links side by side: Hint, Show me.
- What happens: 'Hint' is about 30 x 34 px. 16 px to its right is 'Show me', and a tap on it ends the question at once: the answer appears and the question counts as missed. No question, no way back.
- What should happen: The harmless one and the one that costs the question are not next to each other at that size.
- Why: src/ui/task/TaskView.tsx, .task-help: LinkButton 'Show me' calls submit(0). src/ui/task/task.css:624, gap: var(--s4).
- A way to fix it: On phones give both links at least 44 x 44 px and push 'Show me' to the right edge.

### phone-9: worth fixing. **Done.** (`src/practice/SkillPage.tsx` shows the check icon only when the latest attempt on a drill was right, and marks other tried drills `(tried)`.)

Where: Topic page, for example #skill-acct-cf

- Steps: First session, miss 'From net income to cash from operations' (or press Show me). Open Practice, Cash flow statement, look at Drills.
- What happens: The drill has a tick: '✓ Warm-up'. So does 'NPV and IRR of a project' on the discounting page. In my week account three drills that had never once been fully right had one. Everywhere else in the app a tick means right.
- What should happen: A tick on what I can do, or another sign for 'tried'.
- Why: src/practice/SkillPage.tsx:63-64: before = mind.cards.has(d.item), true after any answer.
- A way to fix it: Show the tick only when the last answer to it was right, and for the others the word 'tried' or a dot.

### phone-10: worth fixing. **Done.** (Added `Lessons` to `PAGES` in `src/find/entries.ts` and a `See the lessons` link in `src/practice/Practice.tsx`.)

Where: Bar, menu, Practice, Find

- Steps: On day one, look for a list of the lessons: the bar, the menu, Practice, and 'lessons' in Find anything.
- What happens: There is a good page with every lesson in order (#lesson), but I found only one way to it: the button 'All lessons' at the end of a finished lesson. The bar, the menu, the Practice page and Find's list of pages do not have it. Typing 'lessons' in Find gives two single lessons. Today offers one lesson at a time.
- What should happen: A student who knows nothing wants to learn first and be asked later. 'Lessons' should be findable.
- Why: PAGES in src/find/entries.ts has no entry for the screen 'lesson'. src/practice/Practice.tsx:28 links only to the words.
- A way to fix it: Add ['Lessons', 'Every lesson, in the order to take them', ['learn', 'course', 'teach me'], 'lesson'] to PAGES, and a link in the lead of Practice.

### phone-11: small. **Done.** (`estimate()` in `src/core/check.ts` says `Exactly.` when `off < 1.005`, and `EstimateAnswer` in `src/ui/task/answers.tsx` avoids repeating the tolerance when the prompt already states it.)

Where: Quick multiplication ('Within 10% counts')

- Steps: New person on Feb 3, question 5: 20,000 customers at $120. Type 2.4, which is exactly right. Check.
- What happens: A green tick and 'Almost exactly.' I looked for what was off. The same on Jan 18 with 2,900 people at $80,000 and the answer 232.
- What should happen: 'Right.' or 'Exactly.'
- Why: src/core/check.ts:184: everything closer than 1.15 times gets 'Almost exactly.'
- A way to fix it: 'Exactly.' when off < 1.005. On the same screen the rule is given twice, 'Within 10% counts.' and 'Anything within 1.1 times either way counts.': keep the first.

### phone-12: small. **Done.** (`src/today/Today.tsx` now counts down remaining answers until `FIRST` (20), matching Progress.)

Where: Today, top of the page

- Steps: Finish a session, come back the next day, finish another, come back the third day.
- What happens: 'After a couple more sessions this page will tell you how an interview would go.' The same sentence after one, two and three sessions (16 answers). Progress knows better at the same moment (seen after 7 answers): '13 more answers and this page can say.'
- What should happen: A promise that gets closer.
- Why: Fixed text in src/today/Today.tsx:41. The limit is 20 answers (FIRST in src/progress/over.ts:13).
- A way to fix it: Use the sentence of Progress: 'Thirteen more answers and this page can tell you how an interview would go.'

### phone-13: small. **Done.** (`src/progress/Progress.tsx` shows `Carry on, N left` and goes to `#session` when a session is open.)

Where: Progress, button 'Warm up, 5 min'

- Steps: Start a session and stop in the middle. Today says 'Carry on, 4 left'. Open Progress and press the yellow button 'Warm up, 5 min'. Stop without answering. Open Today.
- What happens: Progress starts a new session instead of the open one. After that Today says 'Warm up, 5 min': the four questions that were left are gone, without a word. No answers are lost.
- What should happen: While a session is open, the same button everywhere: 'Carry on, 4 left'.
- Why: src/progress/Progress.tsx:53 and 63: warmUp() always calls startSession().
- A way to fix it: When a session is open, show 'Carry on, N left' there and go to #session.

### phone-14: small. **Done.** (`src/today/Today.tsx` hides `.hero-plan` while an open session is shown.)

Where: Today, with an open session

- Steps: Stop a session in the middle, open Today.
- What happens: 'Carry on, 4 left' and 'Start fresh', and right under them '5 questions, about 5 min: accretion and dilution, balance sheet, and discounting.' That line is about Start fresh, but it reads as if it were about the big yellow button.
- What should happen: One number for the thing I am about to press.
- Why: src/today/Today.tsx, .hero-plan is shown in both cases.
- A way to fix it: Leave the line out while a session is open.

### phone-15: small. **Done.** (`src/practice/Practice.tsx` uses the top readiness gain when readiness is known, matching Today and Progress, falling back to `nextSkill()`.)

Where: Today, Practice, Progress

- Steps: After about 20 answers, read on each of the three pages what to do next. Seen on Jan 16 and again on Jan 19.
- What happens: Today: 'What would raise it most: cash flow statement.' Practice: 'Most useful right now: How a company is sold.' On Jan 16 the bottom of Progress said 'Next: income statement'.
- What should happen: One answer to 'what should I do next?', or different words for different things.
- Why: Today.tsx:42 uses readiness().gains[0], Practice.tsx:28 uses nextSkill().
- A way to fix it: Use the same source on Practice and Today.

### phone-16: small. **Done.** (`src/progress/week.ts` says `not fully right` instead of `missed` when at least half of the non-right attempts on the hardest skill scored 0.5 or more.)

Where: Progress, the week in words

- Steps: Miss the income statement question of day one, finish the income statement lesson on day four with most steps partly right ('Mostly there', 'Close'), open Progress.
- What happens: 'Income statement gave the most trouble, with five of five missed.'
- What should happen: What I was told in the lesson was 'Close' and 'Mostly there'. Right after working through a whole lesson, 'five of five missed' is not true to that, and it is hard to read.
- Why: src/progress/week.ts:22 and 28: missed = tries - right, and an answer that is partly right does not count as right.
- A way to fix it: Say 'not fully right' when most of them had half the points or more, or leave lesson steps out of this sentence.

### phone-17: small. **Done.** (Added the phone menu hint next to `Ctrl+R` in `src/content/models/{acct/days.ts,acct/sweep.ts,acct/old-loss.ts,lbo/two-loans.ts,energy/pipeline.ts}`. `src/models/Lab.tsx` folded into `work/H3` by `@h3-sheets`.)

Where: Models on a phone, for example #model-acct-days

- Steps: Open Models, Working capital from days, read the note at the top.
- What happens: 'Where a row is the same across, type the first cell and fill right with Ctrl+R.' There is no Ctrl key. The way that works by touch is hidden behind ⋯: 'Copy right from the first column'.
- What should happen: On a phone, the words for a phone.
- Why: src/content/models/acct/days.ts:48, acct/sweep.ts:85, acct/old-loss.ts:72, lbo/two-loans.ts:88, energy/pipeline.ts:103, src/models/Lab.tsx:44.
- A way to fix it: On touch screens show 'Ctrl+R (on a phone: ⋯, Copy right)'.

### phone-18: small. **Done.** (Added the one-year simple-discount trap in `src/drills/dcf/discount.ts`.)

Where: Drill 'NPV and IRR of a project', one year

- Steps: New person on Jan 12, question 3: '$480m now, $552m in one year. We want 8%.' Take 8% off 552, as most beginners would: 507.84 and 27.84.
- What happens: Both are struck out, 'Not this time.', and no note says what went wrong. With two years the same mistake is named very well: 'You took 6% off once for each year…'
- What should happen: The most natural mistake of a beginner is named in the one-year version as well, which is the first one that many people get.
- Why: src/drills/dcf/discount.ts:19: that trap is only there for t > 1.
- A way to fix it: Add for one year: 'You took 8% off. Dividing by 1.08 is not the same: ask what grows to $552m at 8%.'

### phone-19: small. **Done.** Part H2: the question of the day is kept when it is first shown.

Where: Today, the question in the hall

- Steps: On Jan 13 read the hall question in the morning, do the session, look again.
- What happens: Before: 'What's goodwill?' After: 'What's the difference between cost of goods sold and operating expenses, and why does anyone care?' On Jan 15 it went from 'What does a beta of 1.5 tell you?' to 'How do you work out the cost of equity?' If you meant to answer it later, it is gone. On Feb 3 it stayed the same.
- What should happen: The question of the day stays all day.
- Why: src/today/Hallway.tsx:19-23: 'The same question all day', but the list to draw from depends on the answers so far (p(c) > 0.3).
- A way to fix it: Keep the question of the day in the 'hallway' record when it is first shown.

### phone-20: small. **Done.** (Added `.skill-row.lesson-row { grid-template-columns: minmax(0, 1fr) auto auto; }` under 640px in `src/practice/practice.css`.)

Where: List of lessons (#lesson), phone

- Steps: Finish a lesson, press All lessons.
- What happens: In every row the arrow (or the tick) falls onto a line of its own at the left, under the text, and each row gets taller. The page is 12,900 px long.
- What should happen: Arrow or tick at the right, next to '7 min'.
- Why: src/practice/practice.css:246-249 gives .skill-row two columns under 640 px, but a lesson row has three parts.
- A way to fix it: In that block: .skill-row.lesson-row { grid-template-columns: minmax(0, 1fr) auto auto; }

### phone-21: small. **Done.** (Reduced `.tab` horizontal padding to `12px` under 640px in `src/ui/shell.css` so the fifth tab peeks in on narrow phones.)

Where: Bar at the bottom, 390 px wide

- Steps: Open Today and look at the bar.
- What happens: Today, Practice, Models, Deals. The last one ends at 385 of 390 px, so the bar looks complete. Interviews, Firms and Progress are further right. The only sign is that the last letter of Deals is a little paler.
- What should happen: Half a word at the edge, or something else that shows that it goes on. Interviews is what the app is for.
- Why: The widths of the first four tabs happen to add up to the screen. The chips on the Words page are cut at the edge in the same way.
- A way to fix it: A little less space inside the tabs on phones, so that 'Inter…' shows, or a stronger fade with an arrow.

### phone-22: small. **Done.** (Changed `.welcome h1` font-size minimum to `min(2.125rem, 8.5vw)` in `src/today/today.css`.)

Where: Welcome page, 360 px wide phone

- Steps: Open the app for the first time at 360x640 or 360x780.
- What happens: The page is 373 px wide, because 'minutes at a time.' in the title does not fit. The phone shrinks the whole page a little, and the button is below the screen (see phone-4).
- What should happen: It fits.
- Why: src/today/today.css:140: the title is never smaller than 2.125rem.
- A way to fix it: clamp(min(2.125rem, 9vw), …)

### phone-23: small. **Done.** In part H3, with the other changes to `controls.css`.

Where: Welcome page, last step, 'I am interviewing with energy groups. Add oil and gas.'

- Steps: Get to the last step of the welcome and look for the box.
- What happens: The empty box is a dark gray line on strong blue, contrast about 1.4 to 1. It is easy to miss that there is anything to tick. Once ticked, the box takes the color of the page and only the check mark is left.
- What should happen: A box that can be seen.
- Why: src/ui/controls.css:394-407: border var(--ink-3) and fill var(--blue-fill) are meant for a white page.
- A way to fix it: .welcome .check-box { border-color: #fff } and ticked: white with a blue check mark.

### phone-24: small. **Done.** (Set `rows={2}` and shortened the placeholder in `src/practice/flags.tsx`.)

Where: 'Something looks wrong', phone

- Steps: Answer a question, press Something looks wrong.
- What happens: The example in the box is cut: 'The tax rate says 25% but the answer uses' and under it only the upper half of '30%'.
- What should happen: An example that can be read.
- Why: src/practice/flags.tsx:39: the text box is one line high and the example needs two.
- A way to fix it: Two lines high, or a shorter example ('The answer uses the wrong tax rate').

### phone-25: small. **Done.** (a, c, d, e done in `SkillPage.tsx`, `src/core/check.ts`, `src/puzzle/FillView.tsx`, and `src/core/ai.ts`; b in `src/content/questions/acct/is.ts:28` handed to `@h5-deals` on `work/H5`.)

Where: Wording, five places

- Steps: (a) Topic page of a weak topic. (b) First step under 'How it works' of 'What is EBITDA, and why do bankers use it?' (c) A sorting question with 3 of 6 wrong. (d) The puzzle 'Fill in the statements' on a phone. (e) 'Mark it for me' when Claude's reply cannot be read (I made the pretend Claude do this; I do not know how often the real one does).
- What happens: (a) 'right about 1 times in 10'. (b) 'put back four things, one at a time:' and the table has three rows, because D&A is one of them. (c) 'Mostly there. 3 things to fix.' with half of it wrong. (d) 'type it as (12) or -12', but the number pad has no parentheses, only +/−. (e) 'The answer came back garbled. Try again. Mark it yourself this time.' Two opposite instructions, and no button to try again.
- What should happen: Words that fit what is on the screen.
- Why: (a) src/practice/SkillPage.tsx:46. (b) src/content/questions/acct/is.ts:28. (c) src/core/check.ts, verdict(): score >= 0.5. (d) src/puzzle/FillView.tsx:35. (e) src/core/ai.ts:35 together with src/ui/task/talk.tsx:67.
- A way to fix it: (a) Use timesInTen() from src/progress/say.ts. (b) 'put back three lines' or split D&A into two rows. (c) score > 0.5. (d) On touch: 'use +/−'. (e) Leave 'Try again.' out when 'Mark it yourself' follows.

**Done.** (b) Updated `src/content/questions/acct/is.ts:28` from "put back four things, one at a time:" to "put back three lines, one at a time:". Parts (a), (c), (d), and (e) are handled on `work/H4`.

## A banker looks for questions that are missing or wrong

What already worked well: The end page of a deal: what each choice was worth, "Play on from here", and "How to talk about this in an interview". The best page of the app for a small bank. The deals know how it goes: the question in the parking lot, the price cut two days before signing, whose peg it is, insurance for the promises, a family buyer that says a number once. The answers have the right length, 20 to 40 seconds, and the accounting and enterprise value ones are what I want to hear. The written follow-ups push where I would push, and Hollis's stories with a choice in them are what a managing director asks. src/interview/fair.ts already keeps out questions about somebody else's resume and most follow-ups that hang in the air. It only needs a few more names.

### asked-1: serious

Where: #deal-wells, #deal-gifts and #deal-bolts, scene "What a finding costs", laptop

- Steps: Open Deals and start "The number on the wall". In "The thing in passing" put the ground in Odessa in the book (the first answer, and the better one). Play on to "What a finding costs". Do what Dana says and leave the ground out, because the letters have it already: type 6.7, 0.9 and 7.6. Press Check.
- What happens: Dana: "The ground was in our book, so their letters have it already. Do not let them take it off twice." Then the page strikes out 0.9 and 7.6, writes 2.5 and 9.2 in red, says "2 things to fix." and takes 3 off Gail's trust for "A wrong number was on the page". The answer it calls right takes the ground off a second time. In "A third of it later" 0.5 is struck out for 1.4, and in "Four-cent bolts" 0 for 1.9, both under "Nobody gets to take it off twice."
- What should happen: The sum agrees with the sentence right above it. What is already in the letters does not come off again.
- Why: src/deals/engine/stages/meetings.ts, scene meet.price: line 108 (and mandates/wells.ts:153) adds the sentence when s.spoke is "early", but ask() a few lines below adds up everything from findings(s) and never looks at s.spoke.
- A way to fix it: When s.spoke is "early", leave that item out of the sums in ask() and show it among the facts as "already in the letters". The smaller change is to drop the sentence.

**Done.** Added `due(s)` in `src/deals/engine/stages/meetings.ts` to leave an early-disclosed snag out of the `meet.price` sums, show it as already in the letter(s), and keep singular/plural wording consistent via `alone(s)`. Updated `test/deals/engine/few.test.ts` for the non-double-counted `boat` sum (`0.5` once, `2.3` all).

### asked-2: serious

Where: #deal-wells, the end page, "What each judgment was worth", laptop

- Steps: Play "The number on the wall": five weeks in "How fast", take Blue Norther in "The one to take", and answer "No" to Blue Norther in "Two days before signing". At the end open the rows "The one to take" and "How fast".
- What happens: Row "The one to take": "Blue Norther Energy Capital could not finish. You had given it odds of 95%, and this time the other 5% came up." It could finish. It left because I said no, and the row "Two days before signing" on the same page says so: "a no ended it". Row "How fast": I gave "the usual five weeks", and the page says "The hurry cost more than the oil price did, about $7.7m."
- What should happen: The reason that really applied. This page is where a student learns what a choice did, and two rows teach something that did not happen.
- Why: src/deals/engine/stages/final.ts:163 tells the story of the odds whenever notes.fell is set, and close.ts:51 sets it both for a buyer that could not finish (line 125) and for a proud one that left after a no (line 238). mandates/wells.ts:59: the last branch also catches "full" next to "wait", and its sentence is written for "short".
- A way to fix it: Let fallThrough keep which of the two it was, and give final.ts a second sentence ("left when Gail said no to its price"). In wells.ts write a sentence for five weeks next to waiting, such as "Waiting would have changed who was left at the end, and that was worth about ...".

**Done.** `fallThrough()` in `src/deals/engine/stages/close.ts` records `s.notes.fell = 2` for `'proud'` walk-aways, `src/deals/engine/stages/final.ts` renders "left when ${who} said no to its price", and `src/deals/engine/mandates/wells.ts` adds a dedicated `how === 'full'` explanation when `other === 'wait'`.

### asked-3: worth fixing

Where: #interview, kind "First round", every interviewer, laptop

- Steps: Practice an interview, choose First round, sit it to the end, and note the finance questions. Do that a few times.
- What happens: The questions that nearly every first round has seldom come. An interview holds at least one of the big five (walk me through a DCF, depreciation up by 10, equity value or enterprise value, the ways to value a company, how the statements link) in 9%, 30% and 33% of Theo's first rounds of 10, 20 and 30 minutes, 4 to 25% of Dana's, 1 to 18% of Renata's and 1 to 21% of Hollis's. 31 to 47% of the finance questions are ones the app marks "asked 3 or less of 5". On the page, a beginner with Theo got one finance question in ten minutes: "There's no depreciation line on this income statement." His card promises "The basics, asked plainly: the three statements, enterprise value, and why you want this."
- What should happen: A first round starts with two or three of the classics, every time, and goes somewhere else afterwards. Students fail first rounds on those, and not on bond duration.
- Why: src/interview/script.ts:212, technical(): the weight asks ** 1.4 is too flat against 589 questions, and the subject is drawn first, so a subject with few classics counts as much as accounting.
- A way to fix it: For kind "first", draw the first two or three finance questions from asks 5 and level 1 or 2, with the weights that src/firms/likely.ts already has for an interview (acct.link 8, ev.bridge 7, val.methods 7, dcf.fcf 6, acct.wc 4, dcf.wacc 4). After that go on as now.

**Done.** Exported `CLASSIC_WEIGHTS` from `src/firms/likely.ts` (reused in `MIX.interview`) and updated `technical()` in `src/interview/script.ts` to draw the first two or three finance questions in `kind: 'first'` from `asks === 5`, `level <= 2` items in `CLASSIC_WEIGHTS`.

### asked-4: worth fixing

Where: #interview, First round, Fit and Energy, with Dana, Renata or Hollis, laptop

- Steps: Sit a ten-minute first round or a fit interview with Hollis or Renata and watch the words where it turns from finance to you.
- What happens: "Now tell me something about yourself. Pitch me a stock." "I would like to know who I am talking to. A company beats its earnings estimates, and the stock falls 8%. How does that happen?" "Let's talk about you for a minute. If you worked here, what deal would you pitch, and who would you pitch it to?"
- What should happen: After "tell me something about yourself" comes a question about me. A student starts to answer the first sentence and is then marked on the second.
- Why: src/interview/script.ts, lead(): every question in the story slot gets MANNER.story (lines.ts:62, 87, 112, 137), and gather() puts fit.deals and fit.markets into that slot (line 98).
- A way to fix it: Give questions from fit.deals and fit.markets a lead of their own ("Let us talk about the markets for a minute.") or none.

**Done.** `lead()` in `src/interview/script.ts` now gives `fit.markets` and `fit.deals` their own leads instead of `MANNER[p.who].story`.

### asked-5: worth fixing

Where: #interview, First round and Fit, with Dana, Renata or Hollis, laptop

- Steps: Sit first rounds or fit interviews with Hollis until the story part.
- What happens: "The buyer was worth $2 billion, and its stock fell 6% the day it announced. What does that tell you?" No buyer and no deal was ever mentioned.
- What should happen: A deal that the student brought up, or a question that stands by itself.
- Why: src/interview/fair.ts leaves out the questions that only make sense after another one, and fit.deals-05 is not on its list.
- A way to fix it: Add fit.deals-05 to LEFT_OUT, or begin it with "Say a buyer worth $2 billion announces a deal, and its stock falls 6% that day."

**Done.** Added `'fit.deals-05'` to `LEFT_OUT` in `src/interview/fair.ts`.

### asked-6: worth fixing

Where: the short answers (the ones to say out loud) of the question bank: val, dcf, lbo, ma, energy, mkts, desk

- Steps: Open val.methods-01, val.precedents-01, dcf.tv-01, lbo.basics-01, ma.process-01, fit.markets-05 and energy.price-01, and read the short answers aloud.
- What happens: The words of the trade are missing from what the student will say. In 589 short answers: "precedent" 0 times (it says "past deals"), "perpetuity" 0, "CIM" 0 ("the book"), "indication of interest" 0 ("first offers"), "diligence" 0 ("its checks"), "strategic" 0, "control premium" 0, "basis points" in one ("3.6 points"), "IRR" in three ("20% a year"). "What goes into a CIM?" is answered with "It's the book about the company". Some are hard to say: "comps can pass past deals".
- What should happen: The plain words first, and once in each answer the word that the interviewer is waiting for. The glossary has nearly all of them, so the app knows them. A student who practices the short answers never says them, and to a banker that sounds like somebody who has never read a guide.
- Why: The rule "plain words" in docs/handbook.md was applied to the spoken answers as well.
- A way to fix it: One swap in each of about fifteen answers. val.methods-01: "Precedent transactions: what buyers have paid for similar companies." dcf.tv-01: "Perpetuity growth and exit multiple. The first lets the cash flow grow slowly forever, the second puts a multiple on the last year's EBITDA." lbo.basics-01: "2.5 times its money, about a 20% IRR." fit.markets-05: "High-yield spreads. They were around 360 basis points on Friday." The others are in compared.md.

**Done.** Added trade terms to spoken short answers in `val/methods.ts`, `val/precedents.ts`, `dcf/tv.ts`, `lbo/basics.ts`, `ma/process.ts`, `fit/markets.ts` (and aligned `fit.markets-05` `full`/`follow` to basis points), and `desk/role.ts`. Updated `test/content/numbers/lbo.test.ts` for `lbo.basics-01`.

### asked-7: worth fixing

Where: the question bank, acct.link

- Steps: Look for it: node scripts/ask.mjs acct.link
- What happens: Missing or only touched. Only in parts. acct.is-01, acct.bs-01 and acct.cf-01 give 70 to 80 words each for one statement, and acct.link-01 is only the links. A student who glues them together talks for a minute and a half and runs out of time before the links.
- What should happen: The question: Take me through the three financial statements. A good answer: (1) The income statement covers a period: sales, less costs, interest and tax, down to net income. (2) The cash flow statement starts from net income, adds back what used no cash, takes off what working capital tied up, adds investing and financing, and ends on the change in cash. (3) The balance sheet is one day: assets equal liabilities plus equity. (4) Close with the joins: net income less dividends goes into retained earnings, and the ending cash is the first line of the balance sheet. One minute for all of it.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `acct.link-11` in `src/content/questions/acct/link.ts` (with numeric check in `test/content/numbers/acct.test.ts`).

### asked-8: worth fixing

Where: the question bank, ma.process (or lbo.basics)

- Steps: Look for it: node scripts/ask.mjs ma.process
- What happens: Missing or only touched. No question asks it. It is one line in the mistake note of lbo.basics-06, one line in a lesson and one word pair in a desk.role drill. "Strategic" is in none of the 589 short answers.
- What should happen: The question: Strategic buyer or financial buyer: what is the difference, and who usually pays more? A good answer: (1) A strategic is a company in the same or a neighboring business and means to keep it. A financial buyer is a fund that borrows part of the price and sells again in about three to seven years. (2) The strategic can usually pay more, because it can put part of the savings into the price. The fund is held to the return it owes its investors. (3) When it goes the other way: the fund already owns a company in the industry, debt is cheap, or the strategic has antitrust trouble or a slow board. (4) Price is not all an owner hears: jobs, the name on the truck, keeping a stake, and how sure the closing is.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `ma.process-10` in `src/content/questions/ma/process.ts` (with numeric check in `test/content/numbers/ma.test.ts`).

### asked-9: worth fixing

Where: the question bank, fit.behav

- Steps: Look for it: node scripts/ask.mjs fit.behav
- What happens: Missing or only touched. Only inside the practice interview ("Tell me about a disagreement with someone you worked with.", src/interview/own.ts:78) and as a theme in Stories. The question bank has only the teammate who does not do their share (fit.behav-04), so nobody can study or drill the most common team question.
- What should happen: The question: Tell me about a time a team you were in had a conflict. A good answer: (1) A real disagreement about the work, told in two sentences, without a villain. (2) The other person's side, put fairly. (3) What you yourself did: you went to that person first, alone, and asked what they needed. (4) What was decided, how the two of you worked afterwards, and what you would do sooner next time.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `fit.behav-12` in `src/content/questions/fit/behav.ts`.

### asked-10: worth fixing

Where: the practice interview

- Steps: Give a complete, right answer to a finance question and listen to what comes next.
- What happens: Missing or only touched. Never happens. src/interview/reply.ts:75 tells Claude: "If the answer was complete, or clearly beyond them, do not ask anything."
- What should happen: The question: "Are you sure?" after an answer that was right. A good answer: (1) Do not change a right answer because somebody frowned. (2) Check it out loud in one sentence: assets are down 7.5 and equity is down 7.5, so yes. (3) Say what you are sure of and what you are not. (4) If you do find a slip, name it, put it right and go on. One apology is enough.
- A way to fix it: Tell Claude in reply.ts, once in each interview with Dana, Renata or Hollis, to answer a complete and right answer with a doubt ("Are you sure?", "That is the book answer. What do you think?") or with nothing, and to mark whether the student stays with it.

**Done.** Updated `prompt()` in `src/interview/reply.ts` so non-Theo interviewers may once push back on a complete, right `tech` answer ("Are you sure?" / "That is the book answer. What do you think?") and note whether the student holds it.

### asked-11: worth fixing

Where: the question bank, fit.behav

- Steps: Look for it: node scripts/ask.mjs fit.behav
- What happens: Missing or only touched. fit.behav-05 asks about pressure, and its sample is one emergency (a caterer who cancels). desk.role-05 asks what you would do. Nobody asks what you did when two or three things were due.
- What should happen: The question: Tell me about a time you had several deadlines at once. A good answer: (1) Name what was due and when, two or three things. (2) How you ranked them: who was waiting, and what could not move. (3) Whom you told early, before anything was late. (4) What you let slide, and what came of it.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `fit.behav-13` in `src/content/questions/fit/behav.ts`.

### asked-12: worth fixing. **Done.**

Where: #deal-wells and #deal-gifts, every scene with a sum, laptop

- Steps: Start a deal as somebody who cannot do the sums yet. In each sum press "Show me" without typing anything.
- What happens: Each time: "Gail's trust -5. A wrong number was on the page before Dana caught it." Nobody typed a number. After eight of them, nine in "A third of it later", it ends: "There is no deal. Gail no longer believed what the bank said, and took the company off the market." In "Four-cent bolts" the sale lived through ten, with 18 points left. The scene does not say that looking costs something.
- What should happen: Asking to be shown costs a mark, and does not end the sale. If the associate catches a number, the client never hears of it.
- Why: src/deals/engine/run.ts:46 and 49: a sum that was shown counts as entirely wrong (WRONG = 5), and below LOST = 15 the owner leaves.
- A way to fix it: Let a shown sum cost time ("Dana stayed until two to redo it") or one point, and keep the loss of trust for numbers that somebody typed.

**Done.** Added optional `shown?: true` on `Move` in `src/deals/types.ts` and handled it in `src/deals/engine/run.ts` (`-1` trust with "Dana stayed late to redo the numbers before anything went out.", without counting toward `s.notes.wrong` or `WRONG = 5`). D1 wired `src/deals/DealPage.tsx` to pass `shown: true` when `r.sure === 0`.

### asked-13: worth fixing

Where: the question bank, mkts.macro

- Steps: Look for it: node scripts/ask.mjs mkts.macro
- What happens: Missing or only touched. The first is nowhere. For the second, mkts.macro-02 and -04 explain how the Fed works and never ask for its last move. The app cannot know the figures, so the card has to say where to look them up this week.
- What should happen: The question: How is the market for deals this year, and what is holding it up or back? What did the Fed do last, and what does it do next? A good answer: (1) Up or down on last year, with one number, its source and its date. (2) What it costs to borrow, and whether lenders are willing. (3) Whether sellers and buyers agree on price, and how long funds have held what they own. (4) The Fed: the current range, the last change, what the market expects next, and one sentence on what that does to deals of our size.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `mkts.macro-07` in `src/content/questions/mkts/macro.ts`.

### asked-14: worth fixing

Where: the question bank, energy.basics, energy.price

- Steps: Look for it: node scripts/ask.mjs energy.basics
- What happens: Missing or only touched. "Transition" is in no question (energy.power is about power plants), and OPEC is only named inside answers. At a bank that lives half from oil and gas, I ask the first one to see whether a student will still be here in three years.
- What should happen: The question: Is there still a future in oil and gas? And what is OPEC doing? A good answer: (1) Forecasts for demand disagree, so name one and what it assumes. The world will still use a great deal of both during your career. (2) Gas has its own story: power plants and LNG. (3) What the talk about transition has already changed: less money for drilling, more discipline, fewer and larger companies. That makes work for a bank. (4) OPEC and its partners set output targets and hold most of the spare capacity. Know their last decision, and what a lower price does to the budgets of our clients.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `energy.basics-09` in `src/content/questions/energy/basics.ts` (and checked in `test/content/numbers/energy.test.ts`).

### asked-15: worth fixing

Where: the question bank, energy.finance (or fit.deals)

- Steps: Look for it: node scripts/ask.mjs energy.finance
- What happens: Missing or only touched. fit.deals-01 is about any deal, and its sample is a soup company. energy.finance-03 and -04 say why producers merge, without a deal. In Houston this is the version that gets asked.
- What should happen: The question: Tell me about an oil and gas deal you have read about. Why did they do it? A good answer: (1) Who bought whom, for how much, in cash or shares, and in which basin. (2) Why: more places to drill next to its own, and cost that goes away. (3) What it paid by our own measures: a multiple of EBITDA, a price per flowing barrel, a price per acre. (4) Your own view, and what would prove you wrong.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `energy.finance-07` in `src/content/questions/energy/finance.ts` (with numeric check in `test/content/numbers/energy.test.ts`).

### asked-16: worth fixing

Where: the question bank, desk.role

- Steps: Look for it: node scripts/ask.mjs desk.role
- What happens: Missing or only touched. The words are in the glossary, and fit.why-03 has a small table in its long answer (small firm, large bank). No question, lesson or drill uses either word.
- What should happen: The question: What is the difference between a boutique, a middle-market bank and a bulge bracket? A good answer: (1) Size and kind of client: large listed companies at one end, owners and families at the other. (2) What they sell: a bulge bracket also lends and underwrites. A boutique mostly gives advice. (3) What the analyst does: one section on a big team, or the whole book on a team of four. (4) Where this bank sits, and why that is what you want.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `desk.role-10` in `src/content/questions/desk/role.ts` (linked to `[[Bulge bracket]]` and `[[boutique bank|Boutique]]`).

### asked-17: small

Where: the question bank, fit.markets, val.multiples

- Steps: Look for it: node scripts/ask.mjs fit.markets
- What happens: Missing or only touched. Neither is there. fit.markets-01 is one stock, val.multiples explains multiples and never asks for today's.
- What should happen: The question: I give you a million dollars. Where do you put it? And at what multiple does the market trade right now? A good answer: (1) Ask or decide first what the money is for and how long it can stay. (2) A split among stocks, bonds and cash, with a reason that uses today's rates. (3) One view that is your own, and what would change your mind. (4) The multiple: roughly what the S&P 500 trades at on next year's earnings, looked up this week, against its long average, and why it is above or below. Then the multiple of the industry you are interviewing for.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `fit.markets-08` in `src/content/questions/fit/markets.ts` (linked to `[[P/E]]`).

### asked-18: small

Where: the question bank, fit.markets

- Steps: Look for it: node scripts/ask.mjs fit.markets
- What happens: Missing or only touched. Nobody asks for an industry. The nearest are fit.markets-01 (pitch a stock) and fit.markets-06 (a company you would stay away from).
- What should happen: The question: Which industry do you follow, and what is going on in it? Take a company in it that you like: how does it make money, and what could hurt it? A good answer: (1) One industry you really know, and how a company in it earns its money: price, volume, margin. (2) The two numbers people in it watch. (3) One thing that changed this year, and one deal that came out of it. (4) What could hurt the company you like. An answer without a risk is an advertisement.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `fit.markets-09` in `src/content/questions/fit/markets.ts`.

### asked-19: small

Where: the question bank, fit.why

- Steps: Look for it: node scripts/ask.mjs fit.why
- What happens: Missing or only touched. Only as "Who have you talked to there?" in the practice interview, and only with a real firm on the calendar (src/interview/own.ts). fit.why-02 mentions an analyst in its sample, so the student who learns it has to expect this question next.
- What should happen: The question: Who at our bank have you talked to, and what did they tell you? How did you prepare for today? A good answer: (1) A name, when you talked, and one thing that person said that you could not have read on the website. (2) What you did with it: a deal you looked up, a question you brought. (3) If you talked to nobody, say so, and say what you did instead. Never make one up, we will ask that person. (4) Two or three things you prepared, in one breath.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `fit.why-11` in `src/content/questions/fit/why.ts`.

### asked-20: small

Where: the question bank, fit.behav

- Steps: Look for it: node scripts/ask.mjs fit.behav
- What happens: Missing or only touched. fit.behav-08 is changing somebody's mind, and the boss is only a follow-up of fit.behav-11. An obstacle is nowhere.
- What should happen: The question: Tell me about a time you disagreed with your boss or a professor. And one about something that stood in your way. A good answer: (1) Boss: a question of the work, where you had something they had not seen. (2) You said it once, alone and early, with the evidence. Then you did what was decided. (3) How it turned out, also if you were wrong. (4) Obstacle: say it in one sentence without asking for pity. Then what was in your hands, the steps you took, and where it stands now.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `fit.behav-14` and `fit.behav-15` in `src/content/questions/fit/behav.ts`.

### asked-21: small

Where: the question bank, desk.excel

- Steps: Look for it: node scripts/ask.mjs desk.excel
- What happens: Missing or only touched. desk.excel has shortcuts and formulas. Nobody asks for an honest level or for something the student made, although the app teaches models and a keyboard trainer.
- What should happen: The question: How good are you in Excel, really? What have you built in it? A good answer: (1) An honest level in one sentence. (2) One thing you built, what goes in, what comes out, and who uses it. (3) Names of what you use: SUMIFS, INDEX and MATCH, data tables, and most of it without the mouse. (4) What you cannot do yet. Expect a test right after.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `desk.excel-06` in `src/content/questions/desk/excel.ts`.

### asked-22: small

Where: the question bank, acct.link

- Steps: Look for it: node scripts/ask.mjs acct.link
- What happens: Missing or only touched. The Models let a student build one. No question makes them say it. acct.link-02 is the nearest.
- What should happen: The question: How do you project a balance sheet, and how does a three-statement model hang together? A good answer: (1) Start from the last balance sheet and the projected income statement. (2) Receivables, inventory and payables from days of sales or cost. Fixed assets from capital spending less depreciation. (3) Debt from its own schedule, equity from net income less dividends. (4) Cash comes out of the cash flow statement, and it balances only if everything else is right. Interest on average debt makes a circle, so say how you would handle it.
- A way to fix it: Add it as a question with a sample answer.

**Done.** Added `acct.link-12` in `src/content/questions/acct/link.ts` (with numeric check in `test/content/numbers/acct.test.ts`).

### asked-23: small

Where: the question bank, fit.*, ma.process, val.methods, energy.price

- Steps: node scripts/ask.mjs with fit.curve, fit.why, fit.story, fit.ask, ma.process, val.methods and energy.price
- What happens: Missing or only touched. Strengths, or three words your friends would use (after fit.curve-01). More than you were asked to do (interview only). An offer from us and one from a large bank, which do you take (after fit.why-03). Your student fund: what did you pitch and what happened to it. Anything else I should know (fit.story-06 is near). Selling a company or buying one, how does the work differ (after ma.process-01). When would you not use a DCF (after val.methods-04). WTI and Brent (after energy.price-01).
- What should happen: The question: Eight that are there only as a follow-up or inside the practice interview, and get asked on their own. A good answer: (1) Each has its answer written already as a follow-up, so this is mostly moving them into the bank as short cards of their own. (2) Strengths: two at most, each with a proof, and both useful to an analyst at midnight. (3) The student fund: the price then, the idea in one sentence, the price now, and why you were right or wrong. (4) Anything else: one thing that has not come up and matters, or in two sentences why here. Never "no, I am good".
- A way to fix it: Make each a short question of its own. The answers are mostly written already.

**Done.** Added `fit.curve-09`, `fit.behav-16`, `fit.why-12`, `fit.story-10`, `fit.story-11`, `ma.process-11`, `val.methods-11` (linked to `[[discounted cash flow|DCF]]`), and `energy.price-07`.

### asked-24: small

Where: the question bank: fit.curve, desk.role, acct.link, fit.ask, mkts.macro, mkts.debt, mkts.rx

- Steps: Look for them with scripts/ask.mjs.
- What happens: Eight that I ask now and then, and that would embarrass a student: "You are only a sophomore. Why are you here now, and not next year?" (fit.curve) "You just sent a confidential file to the wrong address. What do you do in the next five minutes?" (desk.role) "Which exams does a new banker take?" (desk.role) "Debits and credits: cash comes in, which side is it on?" (acct.link) "Can you work here legally, and are you free for all ten weeks?" (fit.ask) "What do tariffs, or a strong dollar, do to a company you know?" (mkts.macro) "What is private credit, and what is it doing to buyouts?" (mkts.debt) "Is it a bad company, or a good company with too much debt? How do you tell?" (mkts.rx) "Debit" is in no question, lesson or drill, and neither are the SIE and the Series 79.
- What should happen: A card for each. What a good answer makes is in compared.md section 2. The first one, "You are only a sophomore. Why are you here now?", is close to an A for the student this app is made for: next summer's classes are chosen more than a year ahead, what I have done about it so far, what I will be able to do by the first day, and what I still lack.
- A way to fix it: Start with the sophomore, the confidential file and debits and credits.

**Done.** Added `fit.curve-08`, `desk.role-11`, `desk.role-12`, `acct.link-13`, `fit.ask-08`, `mkts.macro-08`, `mkts.debt-06`, and `mkts.rx-06` (with numeric checks in `acct.test.ts` and `mkts.test.ts`).

### asked-25: small

Where: #deal-wells, #deal-gifts, #deal-bolts

- Steps: Play to "The accountants write back" and compare the day with "Final bids" and "Alone with one buyer".
- What happens: The buyers' accountants cut EBITDA on day 121 to 138. The final bids come on day 155 to 165, and only then is one buyer alone with the company. The book went out without a report from accountants of our own, and the student settled the add-backs on day 9. The words "quality of earnings" and "diligence" are in none of the three deals, although acct.qoe-03 explains that many sellers now get their own report first. All three clients also pay their own taxes ("would be taxed twice").
- What should happen: For companies of $70m to $200m: the seller pays for a quality of earnings report before the launch, a buyer sends its accountants after the letter of intent, and most owner-run companies are S corporations or LLCs that are taxed once.
- Why: The order of the stages. The deal "Twenty percent a year" (mandates/candles.ts) already has the right scene, "Who checks the books first".
- A way to fix it: In the other deals let one line say it ("Our own accountants have been through the books, their report goes out with the CIM"), call the scene what the buyer's people want to take off before they bid, and make one client an S corporation.

**Done.** Added quality of earnings / diligence wording in `meetings.ts`, `gifts.ts`, `wells.ts`, and `bolts.ts`, and added a `'pitch.number:tax'` override in `bolts.ts` treating Cantu Fasteners as an S corporation.

### asked-26: small

Where: #interview, First round, with Renata or Hollis, laptop

- Steps: Read the line under First round, then sit one with Renata.
- What happens: The page says "You, why banking, some finance, a story". A real "tell me about a time" comes in 40 to 50% of first rounds with Renata and Hollis, 57 to 63% with Dana and 71 to 74% with Theo. The others get a stock pitch, the markets or the weakness in its place. Theo never asks about a deal or the markets.
- What should happen: From 20 minutes on, one story every time, and the other thing on top.
- Why: src/interview/script.ts: shape() has one story slot for everything, and choose() draws from stories, deals, markets and weaknesses together.
- A way to fix it: In shape(), from 20 minutes on, one part for a story with a theme and one for the rest.

**Done.** Updated `shape()` in `src/interview/script.ts` so non-fit/non-tech interviews from 20 minutes on (`p.minutes >= 18`) allow `most: 2` story slots, and updated `choose()` to pick a themed story first.

### asked-27: small

Where: #interview, Fit, 30 minutes, laptop

- Steps: Sit a fit interview of 30 minutes with Theo.
- What happens: Eleven or twelve questions in a row begin with "Tell me about a time", "Tell me about a..." or "Tell me about something...", with no word between them.
- What should happen: Three or four stories, each with two or three questions about it, and a sentence between them.
- Why: src/interview/script.ts: the story part of a fit interview fills all the time that is left (most: 12), and lead() gives words only to the first of them.
- A way to fix it: At most five stories in 30 minutes, more follow-ups for each, and a few words before every second one.

**Done.** Capped `fit` stories at `most: 5` in `shape()` and added short bridge lines before every second story question in `lead()` (`src/interview/script.ts`).

### asked-28: small

Where: #interview, superday, laptop

- Steps: Sit a superday to the decision.
- What happens: The page says "they decide the same day" and "You hear the same day", and the phone does ring that day. All four people say goodbye with "within two days".
- What should happen: One of the two.
- Why: MANNER.bye in src/interview/lines.ts:73, 98, 123 and 148 is written for a single interview.
- A way to fix it: In a superday say "You will hear from us today."

**Done.** Added `byeDay` strings on `MANNER` in `src/interview/lines.ts`; `byeLine(p)` in `src/interview/flow.ts` uses them when `p.ground` is set (superday).

### asked-29: small

Where: #interview, superday, laptop

- Steps: Sit a superday and note who asks for your story and why banking.
- What happens: Only the first person does. The next three start with a sum, a valuation or a deal, a few seconds after hello.
- What should happen: Nearly everybody opens with "walk me through your resume" or "why banking", because they have not talked to each other yet. To tell it well a fourth time is a part of the test.
- Why: src/interview/day.ts:98, skipFor(): whatever a colleague has asked is not asked again.
- A way to fix it: Let one of the later three open with "I know you have done this once today. Walk me through your resume."

**Done.** Added `repeatOpen?: boolean` on `Plan` (`src/interview/types.ts`), set it on the second superday interviewer in `src/interview/day.ts`, and added a distinct `i:fit.story/open-again` prompt in `src/interview/script.ts`.

### asked-30: small

Where: #interview, First round and superday, with Theo, laptop

- Steps: Sit first rounds of 30 minutes or a superday with Theo.
- What happens: "Put the mouse down. You're at the top of a column with 2,000 numbers in it. Get me the total." "This total looks wrong to me." "There's no depreciation line on this income statement." There is no computer and no statement in the room or on the page.
- What should happen: Questions that can be answered with nothing in hand, or a page to look at.
- Why: src/interview/fair.ts does not leave out desk.excel-01, desk.excel-04, desk.format-01 and acct.da-08.
- A way to fix it: Add them to LEFT_OUT, or say it differently: "Say you open an income statement and find no line for depreciation. Where is it?"

**Done.** Added `'desk.excel-01'`, `'desk.excel-04'`, `'desk.format-01'`, and `'acct.da-08'` to `LEFT_OUT` in `src/interview/fair.ts`.

### asked-31: small

Where: #interview, sums, laptop

- Steps: Sit first rounds with Dana until she asks for a number.
- What happens: "Here is what you know: share price $54, diluted shares 60m, debt $1,620m, and cash $320m. Birchmoor Outdoor trades at $54 a share. What are its equity value and enterprise value?" It is a table read out loud, with the price in it twice.
- What should happen: How a person says it: "Say a company trades at 54, with 60 million diluted shares, about 1.6 billion of debt and 320 million of cash. What is it worth, to the shareholders and in total?"
- Why: src/interview/script.ts:62 puts the facts of the drill in front of its prompt.
- A way to fix it: Leave out a fact that the prompt has already, round what is spoken, and begin with "Say a company has".

**Done.** `aloud()` in `src/interview/script.ts` omits any fact whose formatted value already appears in `prompt`, keeping the `Here is what you know:` prefix expected by existing tests.

### asked-32: small. **Done.** (H4: `diagnose()` in `src/core/check.ts` returns `undefined` when `got === 0`.)

Where: number boxes everywhere (seen in the deals), laptop

- Steps: In "The number on the wall", scene "The statements arrive", type 0 in both boxes and press Check.
- What happens: "Right digits, a thousand times too small. Check millions against thousands." The answer is 27.2.
- What should happen: No such hint. A zero has no right digits.
- Why: src/core/check.ts, diagnose(): a thousandth of the answer lies within the rounding of 0.
- A way to fix it: Leave diagnose() before the units when got is 0.

H4 supplied the fix in `src/core/check.ts`.

### asked-33: small

Where: the short answers of fit.behav, fit.curve and fit.story, and of lbo.basics-04 and mkts.macro-06

- Steps: Read five of the personal answers one after the other.
- What happens: One voice: a small story, an exact number, a dry last line. "The first version was about me." "I was the first person to get tired of being told it was only me." "I still hate sending something ugly. I send it anyway." "Now I want a job where somebody checks them." Each is good, and five in a row sound learned by heart. lbo.basics-04 breaks its list with a sum about two companies. mkts.macro-06 ends on "For each one I know the level" and names none.
- What should happen: Two or three of them that end on the plain fact, so that a student hears that this is enough. A list in one breath and then one reason. One level, with "look it up this morning".
- A way to fix it: End fit.behav-02 on "The heat was on two days later, and we each got a week's rent back." lbo.basics-04: "Steady cash flow, little capital spending, a strong place in its market, not much debt today, something to fix, and somebody to sell it to later. If I could have only one, the cash flow, because the lenders get paid in bad years too."

**Done.** Updated `fit.behav-02`, `lbo.basics-04` (and `test/content/numbers/lbo.test.ts`), and `mkts.macro-06` in `src/content/questions/`.
