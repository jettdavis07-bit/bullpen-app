# Bullpen

**Get ready for investment banking interviews, five minutes at a time.** Free, open source, and it runs on your own computer.

![A practice question in Bullpen. Depreciation goes up by $46m, and the student has to say what happens on the three statements. Their answer is marked line by line in red pen, with a note beside each mistake.](docs/images/drill.png)

Bullpen asks what banks ask. It works out the right answer with accounting and valuation engines, and it marks yours in red pen, line by line. When a number is wrong, it can often say which mistake leads to it. Then it tells you honestly how ready you are: "If the interview were today, you would get about 7 of 12."

## What is in it

- **486 drills** with fresh numbers every time, on accounting, enterprise value, valuation, discounted cash flow, mergers, buyouts, markets, oil and gas, startups, mental math, fit and life on the desk.
- **589 interview questions**, each with a short answer to say out loud and a longer one to learn from.
- **83 lessons**, one for every skill, with pictures you can change to see what happens.
- **43 models** to build in a spreadsheet that has the keys of Excel, and a trainer for working without the mouse. A finished model can be saved as an Excel file.
- **Eight deals** to run from the first call to the closing.
- **Practice interviews** with four made-up bankers, answers to a camera, and a whole superday.
- **A place for your own search:** firms, dates, people, and the stories you want to tell.

| | |
|---|---|
| ![The first page. It says how many of twelve questions you would get right today, and has one button to start.](docs/images/today.png) | ![Four made-up bankers to practice an interview with: an analyst, an associate, a vice president and a managing director.](docs/images/interviews.png) |
| ![A working capital model in a spreadsheet. Two cells are marked wrong, and a note says which row the formula should have read.](docs/images/model.png) | ![The first scene of a deal. The owner of a company that builds well sites calls the bank because she wants to sell.](docs/images/deal.png) |

## Try it

You need [Git](https://git-scm.com) and [Node](https://nodejs.org) 22 or newer. Then, in a terminal:

```
git clone https://github.com/jettdavis07-bit/bullpen-app
cd bullpen-app
npm install
npm run build
npm run dev
```

Open the address it prints, http://127.0.0.1:8130/.

There is no account and no server. What you do is kept in your browser, on your computer. The page asks Google for its typefaces and nothing else goes over the network. Preferences, in the menu at the bottom left, has a button that saves a copy of everything you did.

### With Claude

Everything above works without any AI. In that case the bankers ask from a written list, and you mark your own answers against a good one.

If you have a [Claude](https://claude.ai) account, Bullpen can also live there as a private page. Then the bankers listen to what you say and ask follow-up questions, and your progress follows you from your phone to your laptop. Open this folder in Claude Code and ask:

> Build Bullpen and make the `dist` folder an artifact that only I can see. The page uses these capabilities: db, user, sample with web search, tts, dictation, downloads, ui, camera and microphone.

## Can you trust the answers?

You will repeat them in a real interview, so this is what most of the work went into.

- The answers are computed. The engine in `src/finance` that writes a question is the one that checks your answer and draws the statements.
- More than 10,000 tests run on every change. They compare the engines with cases worked out by hand, and they check what must always hold: a balance sheet balances, and sources equal uses. Every number in the written questions is worked out again by code.
- AI reviewers that had not seen the answers worked through all of the questions from scratch, and then through the drills, the lessons, the models and the deals. What they found is in [docs/reviews](docs/reviews), and what is left to check is in [docs/WORK.md](docs/WORK.md).
- No banker has gone through it yet. If you are one, an hour of your time would help a lot of students.

Mistakes will still be in there. **If you find one, [please say so](https://github.com/jettdavis07-bit/bullpen-app/issues/new/choose).** Nothing helps the next student more.

## Take part

[CONTRIBUTING.md](CONTRIBUTING.md) says how, whether you write code or not, and also how to put an AI model to work on it.

| Folder | What it holds |
|---|---|
| `src/finance` | The engines that work out every answer |
| `src/drills` | Questions that come with new numbers each time |
| `src/content` | Written questions, lessons, models, and a glossary of 495 terms |
| `src/deals` | The deal simulator |
| `src/sheet` | The spreadsheet, from formulas to keys |
| `src/interview` | Practice interviews, the camera, the superday |
| `src/core` | Marking, saving, the memory schedule, and the planner that picks what comes next |
| `docs/handbook.md` | How it is built and written |
| `docs/design.md` | Who it is for and why it looks the way it does |

It is written in TypeScript with [Preact](https://preactjs.com). There are no other libraries in the app.

## How it was made

AI models wrote almost all of the code and the text. Claude did most of it, and Codex reviewed the accounting engine. A person decides what Bullpen should be and what goes into it.

## License

[MIT](LICENSE). You may use it, change it and share it, also in something you sell, as long as the license text stays with it.

Bullpen teaches. It is no advice on investments, taxes or law. It has no ties to any bank or school, or to Microsoft, Anthropic or OpenAI. The people and companies in its examples are made up.
