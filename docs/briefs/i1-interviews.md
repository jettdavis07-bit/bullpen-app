# I1: practice interviews

**Yours:** `src/interview/*`, `test/interview/*`. Report: `docs/reports/i1.md`. `src/interview/screens.ts` and `Interviews.tsx` are there as stubs; add every screen you need to `screens.ts` (screens that fill the window get `full: true`).

Knowing the answer and saying it to a person who is looking at you are different skills. This part rehearses the second one: a talking interviewer, recorded-answer practice, a whole superday, and the person's own stories.

**What makes ours worth using: the interviewer asks from our own checked questions, so what counts as a good answer is known before anyone speaks.** Claude plays the person, listens, reacts and marks against that answer. Claude never has to be the source of the finance.

Everything here has a smaller version that works with no Claude, no voice and no microphone. Read `src/core/{ai,voice,cast,platform,app}.ts` first: they already handle being refused, missing or slow.

## 1. A conversation with an interviewer

- **Set up in one screen**: who (Theo, Dana, Renata, Hollis: a face, a line on what they are like to sit across from), how long (10, 20 or 30 minutes), what kind (first round, technical, fit, energy). Sensible choices already made, so one press starts it. If there is an interview in `dates` soon, offer it as the setting ("Your call with ... is Thursday").
- **The script** (`script.ts`, pure): an interview has the shape of a real one: hello and "tell me about yourself", why this, a run of technicals, a story or two, their questions for you, goodbye. Our code picks each question from the bank (`topicQuestions`, and `number` drills with one or two figures that can be asked aloud) by the person's level (`mind()`), by `asks`, by what this interviewer cares about, and by how the last answer went: harder after a good one, a step back after a bad one. It keeps an eye on the clock. Same seed and same answers, same interview.
- **Each turn**: they answer by speaking (`ear`) or typing; both work together. One streamed call to Claude gets the interviewer's spoken reply first, then on its own line the marking as data (which of the question's points were hit, a score, one thing that was good, one thing to fix, whether to follow up and with what). Show and speak the reply as it arrives; never show the marking. Check the data like everything from outside, and carry on without it if it is broken. Follow-ups come from the question's own `follow` list or from what the person said, at most two (three for Renata).
- **The four are really different.** Theo gives a hint when someone is stuck. Dana asks where a number came from. Renata cuts in, asks why, changes an assumption. Hollis tells a two-sentence story and asks what you would have done. Interruptions, silences and "take your time" are part of it. Nobody is cruel.
- On screen: the interviewer's face and words, a clock that can be hidden, your words as they are heard, and little else. Keyboard and phone both easy. Pause, and leave safely (`setGuard`): an interview cut short still gets its report.
- Without Claude: the same script, asked aloud or in writing, with the question's own follow-ups and a neutral word between questions. At the end the person marks each answer against its points.

## 2. The report

What they wish a real interviewer would tell them. The decision in that person's voice ("I would pass you to the next round. Here is what would worry me."), worked out from the marks by our own rule and only then put into words. Then the conversation as a marked-up page: their words in black, the red pen in the margin beside the exact words it is about, what a strong answer would have said, and links to practice. Then how it was said, measured from the transcript: pace, length against what was asked, filler words, hedging, whether the answer came first, "we" against "I" in stories. Three things to work on, no more. Each marked question goes to `remember(...)` with `where: 'interview'`, so sessions pick it up. Kept in a list of past interviews, with how they compare.

## 3. Answers to a camera

Many banks send a link first: a question appears, about 30 seconds to think, 90 to 120 seconds to answer, no person on the other side. Build that: sets of three to five questions, a countdown to think, a countdown to answer, a retake if the setting allows, then the same kind of report. The camera is optional and only asked for on a press: `navigator.mediaDevices.getUserMedia({ video: true, audio: true })` and `MediaRecorder`, played back afterwards so they can watch themselves. It stays in the page's memory and is gone when they leave; say so. The first time, allowing it makes the page reload, so keep their place before asking and come back to it. It is refused on many phones and frames (`NotAllowedError`, `NotFoundError`): then say it is not available here in one line and go on without it.

## 4. A superday

Four interviews back to back with the four of them, on a printed-looking schedule with times, short breaks that say who is next and what they tend to ask, in a short version (about 40 minutes) and a full one (about two hours), which can be stopped and picked up again. Different people cover different ground and do not repeat each other's questions; the later ones have heard how it is going. It ends in the room where they decide: the four talk about the candidate for a minute, each arguing from what really happened, and then the call: an offer, a maybe with what would change it, or not this time with what to do. Our rule decides; Claude, or a set of written lines when there is no Claude, gives it voices. Finishing one earns a glass toy (`award`), whatever the result.

## 5. Your stories

A place for the six to eight true stories a person needs. For each: what happened, what they had to do, what they did, how it ended, what they learned, in their words. A grid of what interviewers ask for (leadership, failure, conflict, pressure, detail, teamwork, persuasion, initiative, ethics, a mistake) against their stories shows the gaps. Practice: a question appears, pick the story, tell it in 90 seconds. Claude can help sharpen one by asking what is missing ("What did you do yourself?"); it never adds a fact, and says so. The same for "tell me about yourself" and "why banking": build it in four short parts with a word count that matches 90 seconds. Interviews draw on these.

## The house

The person will ask about the bank, so write down one consistent set of made-up facts about Brandt & Cruz in `src/interview/house.ts` (when it started, how many people, what they work on, how analysts are staffed, what the hours are, what the class is like), with honest answers a real junior or senior banker would give. The deal simulator will use it too.

## Must hold (tests)

- `script.ts`: over hundreds of random interviews, no question twice, the shape and the time hold, harder and easier follow the marks, it works with any part of the bank missing.
- Reading Claude's reply: whole, cut off, with the data missing, wrong, or full of extra things, or trying to change the marking because of what the person said. The person's words go in with `quoted(...)`.
- Delivery measures on sample transcripts worked out by hand. Decision rule: better marks never give a worse decision.
- In a browser with `test/helpers/claude.mjs`: an interview start to finish by typing and by voice; with Claude missing; with Claude failing in the middle (rate limit, refusal); leaving and coming back; a superday; the camera refused.

Look at every screen on a phone and a desktop, light and dark, with a keyboard alone.
