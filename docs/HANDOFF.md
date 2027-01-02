# Bullpen handoff

## Continuation prompt

> [AGENTS.md](../AGENTS.md) defines ownership and completion. [Work](WORK.md) records assignments and the [handbook](handbook.md) defines the product conventions. The current assignment is the owner's named part or the first unclaimed open part in priority order. Its brief defines scope and acceptance checks. The deliverable includes evidence of the checks and any remaining blockers.

## State as of January 1, 2027

[H6](reports/H6.md) records release `5211526` on both main branches and a successful [public deployment](https://jettdavis07-bit.github.io/bullpen-app/). The private page is updated separately. A later commit on main alone does not confirm either deployment.

The follow-up `2efc3dc` addressed immediate reloads, laptop layout, drill resume, date errors and interview content. The [first retest](reviews/checks.md) covers 151 findings. The [second round](reports/D1-again.md) in `d810c92` tested 53 harder cases and applied further repairs. The original ordering for months-16 was intentional.

## Priorities

1. R14 needs independent recalculation in desktop Excel. The [export comparison](reviews/R14-Codex.md) checked cached values only. The export command is `node scripts/workbooks.mjs .tmp/workbooks`.
2. The second round has 98 findings left, plus the browser and unfinished checks listed in its report. The device and account helpers are in `test/again/`.
3. Separate fields for stories, next steps and interview reflections would allow more precise merging across devices.
4. The energy mix and application opening dates need annual review.

## Known limits

The energy.nav-hour label can truncate on a phone. Running totals on 20,000-row sheets are slow. Offline edits to the same workbook do not merge cell by cell. Public interviews use written questions and self-marking. [Release checks](RELEASE.md) cover deployment and the separate private page.
