/**
 * What an interviewer may ask someone they only know from this app.
 *
 * The bank's personal questions were written around sample people. On a practice page that is fine, because the sample answer is there to read. Across a table it is not:
 * the interviewer would state things that never happened ("You got a C in accounting"), or ask about a part of the sample answer ("How did your trade-in sheet work?").
 * The follow-ups of finance questions are written so that they make sense by themselves. See "Questions" in docs/handbook.md.
 */
import type { Drill } from '~/core/exercise';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { topicOf, type TopicId } from '~/core/skills';
import type { Bank, Pool } from './script';

/** Left out of interviews. The first row states a fact about the person that may not be true. The second only makes sense after another question. The third belongs to a first email and a first call. */
export const LEFT_OUT: ReadonlySet<string> = new Set([
  'fit.story-07', 'fit.story-08', 'fit.story-09', 'fit.curve-02', 'fit.curve-03', 'fit.curve-05', 'fit.curve-07',
  'fit.deals-02', 'fit.deals-03', 'fit.deals-05', 'fit.deals-06', 'fit.markets-02', 'fit.markets-03',
  'desk.email-01', 'desk.email-02', 'desk.email-03', 'desk.email-04', 'desk.email-05',
  'desk.excel-01', 'desk.excel-04', 'desk.format-01', 'acct.da-08',
]);
/** Follow-ups that anyone can be asked, whatever they just said. The others belong to the sample answer. */
export const FOR_ANYONE: ReadonlySet<string> = new Set([
  'Did you get in anywhere else?', 'What are you reading at the moment?', 'What would you do differently?', 'What’s your GPA?',
  'What if you get here and hate it?', 'What don’t you like about us?', 'What do you think the hours are like here?', 'Have you spent any time here?', 'What happens to you if oil falls by half?', 'Why not trading, then?', 'And if a consulting firm offers you first?',
  'When did being tired last cost you?', 'Most analysts leave after two years. Will you?', 'If we offered you the job right now, would you take it?', 'Which firms?', 'What if it paid half as much?', 'What will you do with your first paycheck?',
  'What would the others say was annoying about you?', 'What have you failed at since then?', 'When has someone had a problem with you?', 'What went wrong anyway?', 'How do you keep track when five people all want something from you?', 'How do you check your own work?',
  'What’s the last thing you missed?', 'What are you teaching yourself now?', 'What if it had been your boss asking?', 'A VP tells you to leave a bad quarter off a page. What do you do?', 'Ever had feedback you didn’t agree with?',
  'All right. And your greatest strength?', 'What would your last manager say it is?', 'What will your manager say about you?', 'What do you think worried the owner most?', 'The target closed at $29.10, and the offer is $30 in cash. Why the gap?', 'When would the buyer’s stock go up on a deal like this?',
  'What makes everyone else notice?', 'What would change your mind?', 'Who decides what was expected?', 'Would you buy it after a fall like that?', 'We’ve only got time for one.', 'That’s on our website, you know.',
]);

/** The bank without what cannot be asked of just anyone. Finance questions stay as they are. */
export function fair(bank: Bank): Bank {
  const questions = bank.questions.filter((q) => !LEFT_OUT.has(q.id)).map((q) => (topicOf(q.skills[0]) !== 'fit' ? q : {
    ...q, ask: q.ask.replace(/^You’ve never set foot on a rig\. /, ''), follow: q.follow?.filter((f) => FOR_ANYONE.has(f.ask)),
  }));
  return { ...bank, questions };
}

/** A handful of sums from each topic, the same ones every time for the same interview. Working out every sum in the bank takes seconds on a phone, and an interview asks two or three. */
export const SUMS = 10;
export function aFew(bank: Bank, seed: number): Bank {
  const by = new Map<TopicId, Drill[]>();
  for (const d of bank.drills) { const t = topicOf(d.skills[0]); by.set(t, [...(by.get(t) ?? []), d]); }
  return { ...bank, drills: [...by].flatMap(([t, xs]) => (xs.length > SUMS ? new Rng(seed).fork(`few-${t}`).some(xs, SUMS) : xs)) };
}

/** The points of a question are written about an answer: "Says the rest is not on the balance sheet." */
const ABOUT_AN_ANSWER = new Set('Says Shows Names Gives Checks Knows Adds Uses Gets Puts Explains Takes Compares Works Asks Mentions Lands Finds Looks Tests Has Suggests Points Notes Offers Turns Counts Calls Can Includes Allows Raises Accepts Links Agrees Divides Picks Discounts Splits Separates Phases Finishes Adjusts Sells Arrives Comments Remembers Matches Treats Multiplies Notices Goes Keeps Respects Ends Starts Walks Moves Leaves Makes Does Admits Brings Defines Describes Connects Answers States Sets Reads Rounds Spots Tells Stops Warns Draws Follows Ties Builds Backs Reaches Values Writes Weighs Discusses Applies'.split(' '));
/** The same point said to a person, who needs to hear whose words those would be. */
export function toSay(point: string): string {
  const s = text(point).trim(), first = /^[A-Z][a-z]+/.exec(s)?.[0] ?? '';
  return ABOUT_AN_ANSWER.has(first) ? `A good answer ${first.toLowerCase()}${s.slice(first.length)}` : s;
}
/** Theo gives away a small part of the answer when someone is stuck. This puts it in words he can say. The others only ask for the first step. */
export const withHints = (pool: Pool): Pool => ({ ...pool, tech: pool.tech.map((i) => { const p = i.points.find((x) => !x.must) ?? i.points[i.points.length - 1]; return i.hints.length || !p ? i : { ...i, hints: [toSay(p.text)] }; }) });
