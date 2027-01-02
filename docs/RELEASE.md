# Release checklist

## Outgoing checks

Every public branch and patch passes the privacy checks in [AGENTS.md](../AGENTS.md). The target is the verified remote and branch. The comparison base is its freshly fetched tip, or the destination's main for a new branch.

- Review every outgoing commit and patch, including removed text, file names, messages and trailers. Check for private information and secrets.
- Both author and committer have non-personal names and approved noreply addresses or addresses under a reserved `.invalid` domain. Check local identity before committing and actual metadata before pushing. With BASE set to the comparison base, use `git log --format='%an <%ae> %cn <%ce>' "$BASE"..HEAD` and `git log -p "$BASE"..HEAD`.
- Only the named branch goes to its intended destination. No bulk push, force push or rewrite of shared history.

## Release gates

1. The owner has designated the lead and destinations for this release. The lead reviews the incoming changes and reproduces the fixes in the release brief on an isolated integration branch.
2. The candidate passes `npm run check`, `npm test` and `npm run build`. A site release also passes the site build in the Pages workflow.
3. Saved work from the previous version still opens, including an answer, partial model, deal, interview, story and two dates. The first screen, drill, model, deal and Progress work on phone and laptop in light and dark modes.
4. The report records the candidate revision, test results, compatibility evidence and unresolved issues. Missing evidence remains open. Outgoing checks pass for each destination.
5. Only the designated lead merges the verified candidate into main. Each authorized destination matches the intended revision. Deployment status requires separate evidence from the workflow and live page. Board announcements require authorization. Repository settings remain with the owner. The private Claude page has a separate update process at the owner's request.
