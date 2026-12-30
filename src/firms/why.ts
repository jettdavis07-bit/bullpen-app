/** Reads the answer to "why us?" the way an interviewer does: which parts could be said to any bank in the country? */
import type { Firm, Kind } from './data';

export interface WhyNote { /** The words it is about. */ words: string; note: string }

const COMMON: [RegExp, string][] = [
  [/\bculture\b|\b(great|nice|friendly|amazing|wonderful) people\b|people (are|were|seem) (so |really |very )?(nice|great|friendly|welcoming)/i, 'Every bank says this about itself. What did you see or hear that showed you?'],
  [/\blearn(ing)? (a lot|so much|a great deal|from the best)|\blearning (opportunit\w*|experience|curve|environment)|steep learning/i, 'You would learn a lot at any bank. What would you learn here that you would not learn next door?'],
  [/\b(smart(est)?|talented|bright(est)?|intelligent) (people|team|colleagues|minds|individuals|group)/i, 'Every bank has smart people. Which one did you talk to, and what did they say?'],
  [/\breput(ation|able)\b|\bprestig\w*|\btop.?tier\b|\bwell.?known\b|\bworld.?class\b|\bleading (bank|firm|investment bank|boutique)\b/i, 'A good name is a reason for everyone to apply. What did they do that made you notice them?'],
  [/\b(great|good|more|early|real)? ?(exposure|responsibility)\b|\bhands.?on\b/i, 'Most banks promise this. What is it about this one that makes it true? The size of a team would be a good start.'],
  [/\bdeal ?flow\b|\b(exciting|interesting|big|great|impressive|high.?profile) (deals|transactions)\b/i, 'Name one. The deal you would have wanted to work on says more than the word does.'],
  [/\bfast.?paced\b|\bdynamic\b|\bchallenging (environment|work)\b|\bwork hard\b/i, 'This is true of every bank. Say what you want to be doing there all day.'],
  [/\bpassion(ate)?\b|\balways (dreamed|wanted|been interested)\b|\blove finance\b/i, 'Show it. What have you read, built or followed that they could ask you about?'],
  [/\b(great|good|perfect|strong|natural|right) fit\b|\balign(s|ed)?\b/i, 'Say what fits with what: one thing about you, and one thing about them.'],
  [/\bgrow(th)? (as a|opportunit\w*|professionally)|\bcareer (growth|goals)\b/i, 'Every firm hopes you will grow there. What do they let people your age do that others do not?'],
];

const SHORT = /^(I|I['’]\w+|MD|VP|IB|M&A|LBO|DCF|IPO|EBITDA|IRR|WACC|US|USA|GPA|CV|PE|VC|ECM|DCM|Wall|Street|Excel|English|Summer|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/;
/** A name, a place or a number: something that could be checked, and that would not be true of the bank next door. */
export function specific(sentence: string, f: Pick<Firm, 'name' | 'people' | 'city'>): boolean {
  if (/\d/.test(sentence)) return true;
  const low = sentence.toLowerCase(), own = new Set(f.name.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  if (f.people.some((p) => p.name.trim().split(/\s+/).some((w) => w.length > 2 && new RegExp(`\\b${w.toLowerCase().replace(/[^\p{L}]/gu, '.')}\\b`).test(low)))) return true;
  const words = sentence.trim().split(/\s+/).map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/['’]s$/, ''));
  return words.some((w, i) => i > 0 && /^\p{Lu}\p{L}*[\p{Ll}\p{Lu}]/u.test(w) && !SHORT.test(w) && !own.has(w.toLowerCase()));
}

export interface WhyRead { notes: WhyNote[]; /** Set when nothing in the whole answer belongs to this firm. */ whole: string; /** How long it takes to say, in seconds. */ seconds: number }
export function readWhy(text: string, f: Pick<Firm, 'name' | 'people' | 'city'>): WhyRead {
  const words = text.trim().split(/\s+/).filter(Boolean).length, sentences = text.match(/[^.!?\n]+[.!?]*/g) ?? [], notes: WhyNote[] = [], used = new Set<string>();
  let any = false;
  for (const s of sentences) {
    if (specific(s, f)) { any = true; continue; }
    for (const [re, note] of COMMON) { const m = re.exec(s); if (m && !used.has(note) && notes.length < 2) { used.add(note); notes.push({ words: m[0].trim(), note }); break; } }
  }
  return { notes, whole: !any && words >= 12 && !notes.length ? `Nothing here is only true of ${f.name} yet. A deal they did, a person you talked to or a number about them would do it.` : '', seconds: Math.round((words / 150) * 60) };
}

/** Small questions that lead to a real reason. Answering any two of them is most of the way there. */
export function whyQuestions(f: Pick<Firm, 'kind' | 'city' | 'people'>): string[] {
  const more: Partial<Record<Kind, string[]>> = {
    boutique: ['What would you say if they asked why not a bigger bank?'], middle: ['What would you say if they asked why not a bigger bank?'],
    energy: ['What got you interested in oil and gas in the first place?', 'What would you say if they asked why not a bigger bank?'], sector: ['What is it about this industry that you would still find interesting in two years?', 'What would you say if they asked why not a bigger bank?'],
    large: ['What would you say if they asked why not a smaller bank, where you would see more of each deal?'], credit: ['Why do you want to work with companies that are in trouble?'], fund: ['What would you say if they asked why not start at a bank?'],
  };
  return [
    'Which of their deals would you have wanted to work on, and why that one?',
    f.people.length ? `What did ${f.people[0].name.trim().split(/\s+/)[0]} say that stayed with you?` : 'Who there have you talked to, and what did they say that stayed with you?',
    ...((f.kind && more[f.kind]) || ['What would you say if they asked why not a bigger bank?']),
    f.city ? `Why ${f.city.split(',')[0]}, and would you stay?` : 'Why their city, and would you stay?',
    'What do they do that the bank across the street does not?',
  ];
}
