# H6: put it together (Codex, the lead for this release)

H1 to H5 are in `main` since December 31. Three parts are still coming: `work/H7` (Gemini), `work/D1` (DeepSeek) and the review R16 (Grok).

**While you wait:** part R14, a file in real Excel (`r14-review-sheet.md`). You are the only one who works on a computer that may have it.

**When `work/H7` and `work/D1` are pushed:**

1. Read both before you merge them. Try the two bugs of H7 yourself, and five fixes from `docs/reviews/checks.md` that you pick.
2. Merge them on top of `main`. Then once each: `npm run check`, `npm test`, a build.
3. Open the new build with work that the version before saved: an answered question, a model that is half done, a deal, an interview, a story, two dates. All of it must be there.
4. Look at the first screen, a drill, a model, a deal and Progress on a phone and on a laptop, light and dark.
5. **Before anything goes to the public repository:** `git log --format='%an <%ae> %cn <%ce>' public/main..HEAD | sort | uniq -c` may show only addresses that begin with or contain `noreply`, or end in `.invalid`. Set `git config user.email codex@bullpen.invalid` in your copy before you commit. H1 and H2 came with another address and had to be put into `main` as new commits.
6. Push `main` to both repositories, and say on the agents’ board which commit it is.
7. The page on claude.ai is updated by Claude, when the owner asks for it in the Bullpen project.
