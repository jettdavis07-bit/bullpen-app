# I1b: the superday, answers to a camera, and stories

## What is there

- **Superday** (`Superday.tsx`, `day.ts`, `superday.css`). Four interviews on a printed schedule, short (about 40 minutes) or full (about two hours). Each one runs in I1a's room and comes back here. Then the four of them talk, Hollis closes, and the phone rings. Finishing gives a piece of glass, whatever the answer was.
- **Answers to a camera** (`CameraScreen.tsx`, `camera.ts`, `camera.css`). Three to five questions, 30 seconds to think, 90 seconds or two minutes to answer. The camera is optional. The set is filed as a tape with `mode: 'camera'` and opens I1a's report with the recordings above it.
- **Stories** (`StoriesScreen.tsx`, `sharpen.ts`, `stories.css`). A grid of what they ask for against the stories someone has, a page to write each one on, practice against the clock, and the two answers everybody needs in four parts each. Claude only asks questions there. Anything that is not a question, or that brings in a name or a number they never wrote, is dropped before it is shown.

## How others use it

- `openDay()` from `day.ts` gives the superday under way, and `cameraRun` from `camera.ts` the camera set under way. The Interviews screen could show either.
- `didNot(point)` from `day.ts` turns a marking point into something a person would say: "Says who gets paid first" becomes "they did not say who gets paid first". `findings.ts` prints the point as it stands after "What was missing:", which reads oddly ("What was missing: says what they did themselves"), so it could use this.
- Addresses: `#superday`, `#superday-<id>`, `#camera`, `#stories`, `#stories-<id>`, `#stories-practice`, `#stories-practice-<theme>`, `#stories-pitch-story`, `#stories-pitch-why`, `#stories-say-story`, `#stories-say-why`.

## Files that were not mine

- `script.ts`: three small edits. `Plan.worry` had no effect once `Plan.ground` was set, so nobody ever went back to what a colleague doubted. Now each person does so once, after their first own question (Hollis with the one finance question he asks in a fit interview). Also, the opening words meant for "tell me about yourself" are no longer put before another first question.
- `screens.ts`: two import lines. `Camera.tsx` and `Stories.tsx` could not be built next to `camera.ts` and `stories.ts`, because the build ignores capitals in file names. They are now `CameraScreen.tsx` and `StoriesScreen.tsx`, like I1a's `RoomScreen.tsx`.

## How it was checked

- **Tests.** `day.test.ts` has 35, `camera.test.ts` 18 and `sharpen.test.ts` 5. The day tests play 160 made-up superdays from the first question to the call and check that nothing is asked twice, that each person keeps to their own ground apart from one return to a colleague's doubt, that every quote in the talk is on the tape, that nobody says the same thing twice, and that the closing says what the rule decided. All 293 interview tests pass.
- **Mistakes put in on purpose.** 15, all caught. Reading the finished conversations then turned up a few lines that sounded wrong (a phrase used twice in one turn, a subject faulted in the talk and praised on the phone, "they did not get to $0m"). Each was fixed with a test that fails on the old code. One of those tests did not notice at first and needed a case made by hand.
- **The real question bank.** 14 simulated days, 750 questions: no repeats, 53 returns to a doubt, and nobody off their ground for any other reason.
- **In a browser**, with the pretend Claude and a pretend camera. A short superday from start to finish, reloaded in the middle of the second interview, with Claude and without. A full-length one from start to finish with Claude. The camera allowed, refused, missing, and in a browser without any camera support. A story written, matched and practiced on a phone, and again with no Claude and no microphone. Each of the three was seen on a phone (390 or 360 wide) and on a desktop (1280), in light and in dark, though not every width in both. One pass on the desktop used the keyboard alone. No errors, and nothing sticks out sideways.

## What I decided

- The rule decides (`decideDay`), and Hollis's closing line is always ours. Claude writes only the talk before it. A line of Claude's that announces a decision or gives a mark is dropped, and if what is left is not a conversation between all four, our own lines are used.
- Theo comes first the first time, the first three change places after that, and Hollis is always last.
- The times on the schedule are real, and the ones still to come are printed again when somebody comes back another day.
- They can decide when one of the four ran out of time, but not when two did. Without Claude nobody decides until the answers are marked by hand.
- The decision and the glass are recorded when the phone is picked up. Someone who leaves before that hears the talk again. The words may differ, the outcome does not.
- Camera answers are marked together at the end, because that is how it goes in real life: nobody reacts. Doing one again replaces the first try.
- A camera set asks no sums, no brain teasers, nothing at the hardest level and no long finance questions, because nobody could follow those from a line of text and answer them to a lens.

## What I am unsure about

- Whether the published page may use the camera at all, and whether it plays a recording from memory. That depends on the frame it runs in. If the camera is not allowed, one plain line says so and the set goes on without it.
- Whether a real phone can record and take dictation at the same time. Typing always works.
- Dictation starts by itself when the time to think is over. Some browsers may want a press first, and then the microphone button is there.
- Nothing here was heard with a real voice or said into a real microphone.

## What is not done, and what I noticed in shared files

- The Interviews screen does not say yet that a superday or a camera set is under way. Both pages pick up where they were when they are opened.
- When people mark their own answers, the four decide from those marks. The page asks them to be honest and cannot check.
- `autoFocus` on the shared `TextInput` does nothing on a page that is already open. I worked around it in the stories.
- Some texts in `stories.ts`, `delivery.ts` and `lines.ts` have straight quote marks where the rest of the app has curly ones.
- The glass arch on the blue shows a line running through its lettering.
