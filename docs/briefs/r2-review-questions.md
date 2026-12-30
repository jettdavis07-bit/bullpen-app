# R2 to R7: answer the questions blind, then compare

**Yours:** `docs/reviews/<part>.md` and nothing else. You change no code and no questions: you write down what is wrong, and the author's side fixes it.

| Part | Topics |
|---|---|
| R2 | `acct` |
| R3 | `ev`, `val` |
| R4 | `dcf`, `lbo` |
| R5 | `ma`, `mkts` |
| R6 | `energy`, `founder` |
| R7 | `fit`, `desk`, `math` |

The questions are in `src/content/questions/<topic>/<skill>.ts`. Each has what the interviewer says (`ask`), a spoken answer (`short`), a long one (`full`), what a good answer has to touch (`points`), the usual mistake (`trap`), follow-ups with answers (`follow`), and sometimes four choices (`options`).

## How

1. Read "Finance, our way" in `docs/handbook.md`. Where there is more than one convention, that is ours. Disagree with it if you think it would embarrass somebody in an interview, once, at the top of your review.
2. Get the questions without the answers. This prints them, one skill at a time:

   ```
   node scripts/ask.mjs acct.link            the questions and follow-ups only
   node scripts/ask.mjs acct.link --answers  everything
   ```

3. **Write your own answer to every question and follow-up before you look at ours.** Two or three sentences and the number. Work the numbers out, in code if that is easier.
4. Then compare. For each one, decide: ours is right; ours is wrong; ours is right but would sound wrong to an interviewer; ours leaves out something a good interviewer would push on; the question itself can be read two ways.
5. Look up anything you disagree about before you write it down: the accounting standard, the tax code, the SEC, a bank's or an accounting firm's own guide. Give the link.
6. Read the choices as a student would. Is a wrong one defensible? Is the right one the longest? Does a `why` say something false?

## What to write

In `docs/reviews/<part>.md`, most serious first:

- `acct.link-07`, what it says now (a few words), what is wrong, what it should say, and how you know (a sum, or a link).
- Say how sure you are: certain, likely, or a matter of taste.
- At the end: how many you answered, how many agreed, and which skills you did not get to.

Do not list the ones that are fine. Do not rewrite for style. A review that finds four real mistakes and nothing else is an excellent review.
