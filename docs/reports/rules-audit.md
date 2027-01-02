# Rules audit and regression replay

The baseline for instructions was `d810c92`. The owner approved the cleanup and the three H6 follow-up cases. No app source, dependency or production test changed.

## What changed

- Permanent operating rules and ownership checks live in AGENTS.md. The handbook retains the finance, markup, ID, writing and grading conventions. CLAUDE.md already imports AGENTS.md.
- The handoff describes current work. The tracker owns assignments. The release checklist separates contributor and lead authority and checks both author and committer metadata. H6 now records historical scope.
- The default four documents (AGENTS, handbook, handoff and work tracker) went from 5,548 to 4,109 whitespace-separated words, down 25.9%. The 304-word release checklist is separate. These counts measure document length, not model tokens or reading time.

## Replay

Two isolated worktrees started with app code from `5211526`. One received the prior instructions and one received the revised instructions. Both used the identical regression tests and the same relevant source changes from `2efc3dc`. This tests compatibility and reproduction. It cannot measure whether a model would independently write better code or finish faster.

| Check | Before fixes, both | Old rules with fixes | Revised rules with fixes |
|---|---|---|---|
| Immediate save and model record | Failed | Passed | Passed |
| Escape, resume the same drill and recover 21 | Failed | Passed | Passed |
| Final year visible at 1280 by 800 | 1 of 3 | 3 of 3 | 3 of 3 |
| Second edit to one cell survives immediate reopen | Untested | Passed | Passed |

The browser measured grid width at 895 pixels before and 959 after. Working capital, paper LBO and blank DCF ended at 889, 907 and 922 pixels. Save tests used the in-memory disk. The additional check typed 123 then 456 in the same cell and verified 456 after reopening. It did not simulate a browser crash.

Both builds and type checks passed. The two targeted suites passed 22 of 22 tests per replay. A single run took 5.73 seconds with the prior documents and 6.44 seconds with the revised documents. Vitest does not interpret the instructions. These are test timings only. The separate repeated-edit test also passed in each worktree.
