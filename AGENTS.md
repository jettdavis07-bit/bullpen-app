# Working on Bullpen

Bullpen prepares college students for investment banking interviews. [Handoff](docs/HANDOFF.md) lists current priorities, [Work](docs/WORK.md) records ownership and status, and the [handbook](docs/handbook.md) defines code, content and finance conventions. Each assignment uses the relevant brief in `docs/briefs/` or the owner's explicit scope.

## Ownership

- An assigned part takes priority. Otherwise the first open part with no remote claim is available. A claim consists of an owner entry in `docs/WORK.md` on the task branch and a remote `work/<part>` branch based on freshly fetched main. Check remote claims first. A collision means the part is taken.
- Each contributor has a separate worktree. In a shared folder the handbook's isolation rules apply. No rewriting main or changing another contributor's branch.
- The brief defines editable files and the report path. Shared dependencies outside scope appear in the report and require coordination before edits. Additional agents require explicit owner authorization.
- Contributors push only their own task branch. Only the designated lead can merge and publish under the [release checklist](docs/RELEASE.md). A handoff alone grants no release authority.

## Public repository

Every branch is public. New diffs, patches, commit messages and metadata exclude private chats, personal notes, application lists, secrets, account emails and real personal identities, schools or employers. Scenarios use fictional names. Original writing only. The [outgoing checks](docs/RELEASE.md#outgoing-checks) apply to every push.

## Completion

- A bug fix starts with independent reproduction and a failing regression check. Relevant tests and `npm run check` pass in the isolated worktree. The handbook covers shared workspaces and finance tests. For drills see `test/helpers/drillbook.ts` and `test/finance/statements/`.
- The report at the brief's path or `docs/reports/<part>.md` and the owner summary identify changes, checks and results, decisions, uncertainty and blockers. Completion requires evidence for the acceptance criteria. Unverified work stays marked open.
- Owner updates use plain language and explain unfamiliar technical terms where useful. Personal history, unrelated preferences and generic model prompts have no role in project decisions.
