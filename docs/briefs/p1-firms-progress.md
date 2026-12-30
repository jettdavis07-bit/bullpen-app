# P1: firms, dates and progress

**Yours:** `src/firms/*`, `src/progress/*`, `test/firms/*`, `test/progress/*`. Report: `docs/reports/p1.md`. The `screens.ts` files and first screens are there as stubs; add every screen you need to `screens.ts`.

## Firms

Recruiting for a small bank means fifteen conversations with fifteen firms, each at a different stage. People lose track, and walk into a call without knowing the last deal the firm did. This is where they keep it, and what turns it into preparation.

- **The list.** Each firm: name, city, what kind of bank, the group, where things stand (looking, applied, talking, interviewing, offer, closed), what happens next and when. Sorted by what needs them first. Quick to add on a phone: a name is enough. Nothing ever says "overdue" or counts days without contact.
- **People** at each firm: name, role, how they met, what was said, what to ask next time. **Dates**: interviews, calls, deadlines, using `dates` from `src/core/app.ts` so they show on the first screen too, with a file for their calendar (`.ics`, right in Outlook, Google and Apple, with time zones).
- **Bring in a list.** Paste or open a CSV or a block copied from a spreadsheet. It guesses which column is which, shows what it understood, lets them fix it, and merges with what is there without doubling. One format to handle perfectly, header and all: `id,date_found,firm,role,program_term,city,url,deadline,status,source` with statuses `new, target, researched, drafted, approved, contacted, closed`. Quotes, commas inside quotes, Windows line endings, a byte order mark, blank lines. Links are shown only if they start with `https://`.
- **A prep sheet for each firm**, built to be read ten minutes before a call: what they do, two or three deals to know, why this firm in the person's own words, who they are meeting, five questions to ask, the questions they are likely to be asked (from our bank, by the kind of firm and the kind of meeting), and their stories (`kit.shelf('stories')`, written by another part: read it if it is there, with every field optional).
  - With Claude and web search (`askClaude` with `web`), a press looks the firm up and fills in the public facts, each with its source as a link and a box to tick once they have checked it. Before the first time, say in one line that the firm's name is sent to a web search; send nothing else about the person. Without it, the sheet has the right blanks and says where to look.
  - "Why us" is theirs to write. The app asks good questions ("What would you say if they asked why not a bigger bank?") and points out when a reason would fit any bank.
- **Calls with people at banks** (coffee chats): questions by who they are talking to, notes during, and afterwards a thank-you note they can copy. The app never sends anything, and says so where it matters.
- **The day of an interview.** One calm page: when and where, who, the prep sheet, ten easy questions they can already do, their opening, their questions to ask, and nothing new to learn. It shows itself on the day and is reachable before.

## Progress

What a person would want to know, in the order they would ask it.

- **Would I pass?** Readiness from `src/core/mastery.ts` with its honest range, over time (a chart with the range), what moved it, and what would raise it most, each a press away from doing it.
- **Where I stand** by topic and skill: how likely an interview-level question goes right, how sure we are of that, when it was last tried.
- **How well I know what I know.** They say how sure they are before each check: show how often "sure" was right, in words first ("When you say you are sure, you are right 8 times in 10"), and what to do about it.
- **What I got wrong.** Every question missed, most recent and most often first, by skill, with a press to see the same one again (the log keeps its seed) or another like it. One that has since been answered right moves out of the way.
- **What I have done**: lessons, models, interviews, deals, and the glass on the shelf (`toys`), larger here, which can be turned around. Time spent, as a plain record by week. Empty days are simply not mentioned.
- A look back at the last seven days in four sentences, worked out from the log, with one suggestion.
- When there is not enough to say something, say what is missing ("Three more answers in valuation and this will have a number").

Charts come from `src/ui/charts` where they fit (at most six series, one axis, labels not only color). If you need a kind that is missing, draw it in your own folder in the same style.

## Must hold (tests)

- Import: twenty small files, including broken ones; bringing in the same file twice changes nothing; a changed status updates; nothing the person wrote is ever overwritten without asking.
- `.ics` against the standard: line folding, escaping, time zones, an all-day deadline.
- Progress on made-up histories: nobody, one answer, a week, a year of answers (10,000, still quick), only wrong answers, only one topic. Readiness over time ends where the first screen says it is now.
- In a browser with `test/helpers/claude.mjs`: add a firm on a phone; import; look a firm up, with the lookup failing halfway; the interview day page; every screen with nothing in it and with a lot in it.

Match how the rest of the app looks: read `src/ui/tokens.css`, `src/ui/base.css`, `src/practice/*`, `src/today/*` and `docs/design.md`. Private things about other people (names, notes) stay in the person's own storage and never go into a prompt that searches the web.
