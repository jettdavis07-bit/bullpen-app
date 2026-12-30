# G1: the glossary

**Yours:** `src/content/glossary/*.ts` (one file per heading in `docs/terms.md`), `src/content/glossary/index.ts`, `src/content/glossary/types.ts`, `test/content/glossary.test.ts`. Report: `docs/reports/g1.md`.

Anywhere in the app, a term with a dotted line under it opens a small card. The card has to make sense to a college sophomore in ten seconds, on a phone, in the middle of something else.

## Shape

```ts
export interface Term {
  /** `termId(name)` from src/core/rich.ts: "Net debt" is "net-debt". */
  id: string;
  name: string;
  /** Other ways people say or write it: "NWC", "working cap". */
  aka?: string[];
  /** One or two plain sentences, 12 to 45 words. Says what it is before what it is for. */
  def: Rich;
  /** A short example with numbers, 10 to 60 words. Most terms should have one. */
  example?: Rich;
  /** In math markup without braces: "Net debt = debt - cash". */
  formula?: string;
  /** Why an interviewer brings it up, or the mistake people make with it. One sentence. */
  watch?: Rich;
  skill: SkillId;
  /** Two to four related terms, by id. */
  see: string[];
}
export const glossary: readonly Term[];
export function term(id: string): Term | undefined;         // finds by id or by any aka
export function searchTerms(query: string, max?: number): Term[]; // forgiving: "ebitda marg", "net wrking capital"
```

Cover every term in `docs/terms.md`, no more and no fewer.

## Care

- Start from a word they already know. "Accounts payable: money the company owes its suppliers for things it already received."
- A definition may link to other terms, but never to itself, and it has to make sense without following the link.
- Follow the conventions in the handbook ("Finance, our way") and US GAAP. Where people use a term in two ways, give ours and mention the other.
- Nothing that goes out of date: no current rates, prices or tax credits by year.
- Do not copy definitions from anywhere.

## Must hold (tests)

- Every term in `docs/terms.md` is there once, ids match `termId(name)`, no id or `aka` is used twice, `see` points at terms that exist, `skill` is a real skill.
- Every text passes `problems()` in `test/helpers/text.ts`; formulas pass `mathProblems()`; lengths are inside the limits above.
- `searchTerms` finds the right term first for at least 40 queries people would really type, with typos and abbreviations.
