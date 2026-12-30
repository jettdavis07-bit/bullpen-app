/** What one glossary card holds. */
import type { Rich } from '~/core/exercise';
import type { SkillId } from '~/core/skills';

export interface Term {
  /** `termId(name)` from src/core/rich.ts: "Net debt" is "net-debt". */
  id: string;
  name: string;
  /** Other ways people say or write it: "NWC", "working cap". No two terms share one. */
  aka?: string[];
  /** One or two plain sentences, 12 to 45 words. Says what it is before what it is for. */
  def: Rich;
  /** A short example, 10 to 60 words, usually with numbers. test/content/glossary.test.ts works each sum out again. */
  example?: Rich;
  /** In math markup without braces: "Net debt = debt - cash". */
  formula?: string;
  /** What an interviewer picks at, or the mistake people make. One sentence. */
  watch?: Rich;
  /** Where "Practice this" goes. */
  skill: SkillId;
  /** Two to four related terms, by id. */
  see: string[];
}

/** What the files here hold. The id comes from the name, so the two can never disagree. */
export type Entry = Omit<Term, 'id'>;
