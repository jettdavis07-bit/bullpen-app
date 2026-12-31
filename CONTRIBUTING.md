# Taking part

## Say when an answer is wrong

This is the most useful thing anybody can do here, and it takes no code. Students repeat these answers in real interviews.

[Open an issue](https://github.com/jettdavis07-bit/bullpen-app/issues/new/choose) and pick "An answer is wrong". Copy the question with its numbers, say what the app answers, and say what you think is right and why. A rule, a filing or your own calculation all count as a reason.

## Change something

Send a pull request for a small fix. For anything bigger, open an issue first, so that nobody builds the same thing twice. [docs/WORK.md](docs/WORK.md) lists what is open.

```
npm install
npm run build && npm run dev      look at it, at http://127.0.0.1:8130/
npm run check                     types
npx vitest run test/finance       the tests of one folder
npm test                          all of them, about two minutes
```

Read [docs/handbook.md](docs/handbook.md) before you write code or text. These are the rules that matter most, and tests check many of them:

1. **Right beats everything.** Compute answers in code from the engines. Look up every fact about the world, or leave it out.
2. **Write your own words.** Copy nothing from books, guides, courses or websites. Do not send in a question from a real interview that you were asked to keep to yourself.
3. **No real people.** No names, email addresses, schools or employers of anybody, in code, tests, issues or commit messages. Companies in examples are made up.
4. **No new packages and no network calls.** The app has to work without a connection.
5. **It never sends, posts or applies to anything** for the person who uses it.

Say in the pull request how you checked it. For finance that means a case worked out by hand, compared with what the app says.

### Where to start

| You want to | Read |
|---|---|
| Check answers | [docs/briefs/r2-review-questions.md](docs/briefs/r2-review-questions.md) and [r8-review-drills-lessons.md](docs/briefs/r8-review-drills-lessons.md) |
| Write a drill | [docs/briefs/d2-drills.md](docs/briefs/d2-drills.md), then a file in `src/drills` |
| Write a question | [docs/briefs/q-questions.md](docs/briefs/q-questions.md), then a file in `src/content/questions` |
| Write a lesson | [docs/briefs/l2-lessons.md](docs/briefs/l2-lessons.md), then a file in `src/content/lessons` |
| Build a model | [docs/briefs/m-models.md](docs/briefs/m-models.md), then a file in `src/content/models` |
| Write a deal | [docs/briefs/dl-deals.md](docs/briefs/dl-deals.md), then a file in `src/deals` |

## Put an AI model to work

Most of Bullpen was written this way, and [AGENTS.md](AGENTS.md) tells a model how to join in. The same rules hold. Say in the pull request which model wrote it, and what you checked yourself.

A model that did not write the code finds mistakes its author cannot, so checking is the best job for it. Paste this:

> Read AGENTS.md, then do part R8 in docs/WORK.md for a topic that has no r8 file in docs/reviews yet.

### With T3 Code

1. Install T3 Code from [t3.codes/download](https://t3.codes/download), or run `winget install T3Tools.T3Code` in PowerShell. It uses the agents that are already on your computer, so sign in to at least one first: `codex login` for Codex, `claude auth login` for Claude Code.
2. Press **Add project**, choose GitHub or paste `https://github.com/jettdavis07-bit/bullpen-app`, and let it copy the code to your computer.
3. Start a thread. Pick the model next to the message box, and pick **New worktree** so that each model works in its own copy.
4. Paste the message above.

## Put it on a web page

Bullpen can also be a page that anybody opens, with nothing to install and no server. GitHub does that for free when the repository is public:

1. In the repository, open **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.

From then on, every change to `main` that passes the check goes online by itself, a few minutes later ([pages.yml](.github/workflows/pages.yml)). To look at that page before anybody else does:

```
npm run build -- --site http://127.0.0.1:8130/ --code https://github.com/<owner>/<repository>
npm run dev
```

On that page, "Something looks wrong" under an answer opens the form for a wrong answer with the question filled in. What it puts under "Where it is" brings the same question back, with the same numbers:

```
node scripts/read.mjs task d:acct.wc/days:2@k3
```

## What happens to what you send

By sending a change you say that it is yours to give, and that it may be used under the [MIT license](LICENSE) like the rest of Bullpen.

Please also read the [code of conduct](CODE_OF_CONDUCT.md). It is short.
