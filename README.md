# Bullpen

An interview trainer for finance students: five minutes at a time, with real math under it.

It asks the questions investment banks ask, checks the answers with working accounting and valuation engines, marks them up in red pen, and says honestly how ready you are. It covers accounting, valuation, mergers, buyouts, oil and gas, markets, startups, mental math and fit.

**Status: being built.** The core and the accounting engine are done and tested. The screens are next, so there is nothing to click yet. [docs/WORK.md](docs/WORK.md) shows what is done, who is on what, and what is open.

## Work on it in T3 Code

1. Install T3 Code from [t3.codes/download](https://t3.codes/download), or run `winget install T3Tools.T3Code` in PowerShell. It uses the agents already on your computer, so sign in to at least one first: `codex login` for Codex, `claude auth login` for Claude Code.
2. Press **Add project**, choose GitHub or paste `https://github.com/jettdavis07-bit/bullpen`, and let it copy the code to your computer.
3. Start a thread. Pick the model next to the message box, and pick **New worktree** so that each model works in its own copy.
4. Paste one of the messages below.

You need [Node](https://nodejs.org) 22 or newer on the computer for the tests.

### Messages to paste

**Best first job for a model that did not write the code: look for mistakes.**

> Read AGENTS.md, then do part R1 in docs/WORK.md. Check the accounting engine for wrong finance.

**Build a part.** Change F4 to any part marked open.

> Read AGENTS.md, then do part F4 in docs/WORK.md. Work on a branch called work/f4 and push it when the tests pass.

Claude merges finished branches as it goes, so you do not have to.

## Run it

```
npm install
npm test          every check
npm run check     types
npm run size      how big it is
```

## What is where

| Folder | What it holds |
|---|---|
| `src/core` | Questions and how they are marked, saving, the memory schedule, the planner, voice, Claude |
| `src/finance` | The engines that work out every answer |
| `src/drills` | Questions that come with new numbers each time |
| `src/content` | Written questions, lessons, glossary |
| `docs/handbook.md` | How it is built and written. Every contributor reads it |
| `docs/briefs` | One page per part: what to build and what has to be true when it is done |
| `docs/reports` | What each finished part does and how it was checked |
