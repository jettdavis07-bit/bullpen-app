/**
 * Questions worth asking a person at a bank, by who they are. Each one can only be answered by someone who works there, so it cannot be
 * looked up, and none of them asks for a job.
 */
import { Rng } from '~/core/rng';
import type { Kind, Person, Who } from './data';

export type Meeting = 'call' | 'interview';
type For = Who | 'any' | 'alum' | 'last';
export interface Question { id: string; for: readonly For[]; ask: string; /** Only makes sense at these kinds of firm. */ kinds?: readonly Kind[]; only?: Meeting }

const SMALL: readonly Kind[] = ['boutique', 'middle', 'energy', 'sector'];
const q = (id: string, who: For | readonly For[], ask: string, rest: Partial<Question> = {}): Question => ({ id, for: Array.isArray(who) ? who : [who as For], ask, ...rest });

export const QUESTIONS: readonly Question[] = [
  q('new-skill', 'analyst', 'What are you working on now that you could not have done six months ago?'),
  q('staffing', 'analyst', 'How does work get handed out here? Does one person assign it, or do people come to you?'),
  q('taught', 'analyst', 'Which deal has taught you the most so far, and what was your part in it?'),
  q('expected', 'analyst', 'What did you think this job would be before you started, and what is it really?'),
  q('offers', ['analyst', 'associate'], 'Think of the summer analysts who got offers. What did they do differently from the rest?'),
  q('before', 'analyst', 'What do you wish you had learned before your first day?'),
  q('two-people', 'analyst', 'What do you do when two people need something from you on the same night?'),
  q('trust', 'associate', 'What separates an analyst you trust with a model from one whose work you check line by line?'),
  q('first-look', 'associate', 'What is the first thing you look at when an analyst sends you a draft?'),
  q('longer', 'associate', 'On a normal sale, which part of the work takes longer than people expect?'),
  q('changed', 'associate', 'What changed the most when you became an associate?'),
  q('split', 'associate', 'How much of your time goes to live deals, and how much to winning the next one?'),
  q('chose', ['associate', 'vp'], 'What made you choose this group over the others you could have joined?'),
  q('clients-ask', 'vp', 'What are your clients asking you about the most right now?'),
  q('falls-apart', 'vp', 'When a deal falls apart, what usually went wrong?'),
  q('easier', 'vp', 'What does a good analyst do that makes your week easier?'),
  q('buyers', 'vp', 'When you run a sale, how do you decide which buyers to call first?'),
  q('worry', 'vp', 'At what point in a deal do you worry the most?'),
  q('mix', ['vp', 'md'], 'How has the work coming in changed over the last year?'),
  q('not-larger', 'md', 'What do clients come to you for that they would not get from a larger bank?', { kinds: SMALL }),
  q('not-smaller', 'md', 'What do clients get from this group that a smaller bank could not give them?', { kinds: ['large'] }),
  q('in-front', 'md', 'How can you tell, in one conversation, that someone will be good in front of a client?'),
  q('find-you', 'md', 'How do most of your clients find you?', { kinds: SMALL }),
  q('proud', 'md', 'Which deal are you proudest of, and why that one?'),
  q('how-long', 'md', 'How long have you usually known an owner before they decide to sell?', { kinds: SMALL }),
  q('since', 'md', 'What is different about getting a deal done today, compared with when you started?'),
  q('years-ahead', 'md', 'Where do you think most of your work will come from over the next few years?'),
  q('from-here', 'recruiter', 'What does the process look like from here, and when do decisions usually get made?'),
  q('technical', 'recruiter', 'Is there a technical part to the interviews, and what does it cover?'),
  q('how-many', 'recruiter', 'How many summer analysts do you take, and how are they matched with teams?'),
  q('second-round', 'recruiter', 'What do the people you bring back for a second round usually have in common?'),
  q('explain', 'recruiter', 'Is there anything in my application that you would like me to explain?'),
  q('come-back', 'recruiter', 'How many of last summer’s analysts are coming back full time?'),
  q('got-here', 'alum', 'How did you get from our school to this firm, and what would you do differently?'),
  q('useful', 'alum', 'Which classes or clubs turned out to matter for this job, and which did not?'),
  q('harder', 'alum', 'Did coming from our school make anything harder, and how did you deal with it?'),
  q('surprised', ['any', 'other'], 'What surprised you the most after you joined?'),
  q('not-enjoy', ['any', 'other'], 'What kind of person does not enjoy working here?'),
  q('my-place', ['any', 'other'], 'If you were in my place, what would you spend this semester on?', { only: 'call' }),
  q('get-wrong', ['any', 'other'], 'What do people outside get wrong about this firm?'),
  q('good-week', ['any', 'other'], 'What does a good week look like for you?'),
  q('stay', ['any', 'other'], 'What has kept you here?'),
  q('oil-mix', 'any', 'How much of your work is buying and selling fields, and how much is whole companies?', { kinds: ['energy'] }),
  q('oil-price', 'any', 'When the oil price moves a lot, what do your clients want to do differently?', { kinds: ['energy'] }),
  q('engineers', 'any', 'How much of a valuation here is done together with engineers?', { kinds: ['energy'] }),
  q('which-side', 'any', 'Do you mostly work for the company in trouble, or for the people it owes money to?', { kinds: ['credit'] }),
  q('how-early', 'any', 'How early do companies usually call you, and how early should they?', { kinds: ['credit'] }),
  q('industry', 'any', 'What would I need to understand about this industry to be useful in my first month?', { kinds: ['sector'] }),
  q('matched', 'any', 'How do people end up in one group and not another?', { kinds: ['large'] }),
  q('together', 'any', 'When do two groups here work on the same deal, and how does that go?', { kinds: ['large'] }),
  q('whole-deal', 'any', 'With a team this size, how much of a deal does one analyst get to see?', { kinds: ['boutique'] }),
  q('owners', 'any', 'Are most of your clients families, founders or investment funds, and does that change the work?', { kinds: ['middle', 'boutique'] }),
  q('reach-you', 'any', 'How do new deals reach you: from banks, from people you know, or from calls you make yourselves?', { kinds: ['fund'] }),
  q('after-buying', 'any', 'Once you own a company, how involved do you get in running it?', { kinds: ['fund'] }),
  q('someone-else', 'last', 'Is there anyone else you think I should talk to?', { only: 'call' }),
  q('write-again', 'last', 'Would it be all right if I wrote to you again once I have applied?', { only: 'call' }),
  q('doubt', 'last', 'Is there anything about my background that makes you hesitate? I would like the chance to answer it.', { only: 'interview' }),
];

export const WHO: { id: Who; name: string }[] = [
  { id: 'analyst', name: 'Analyst' }, { id: 'associate', name: 'Associate' }, { id: 'vp', name: 'Vice president or director' },
  { id: 'md', name: 'Managing director or partner' }, { id: 'recruiter', name: 'Recruiter' }, { id: 'other', name: 'Someone else' },
];
const ROLES: [RegExp, Who][] = [
  [/recruit|talent|\bhr\b|human resources|campus/, 'recruiter'], [/managing director|\bmd\b|partner|founder|owner|\bceo\b|chair|\bhead\b/, 'md'], [/vice president|\b[ase]?vp\b|director|principal/, 'vp'],
  [/associate/, 'associate'], [/analyst|intern\b/, 'analyst'], [/president/, 'md'],
];
/** "Senior Associate, M&A" is an associate. Empty when the words do not say. */
export const whoFrom = (role: string): Who | '' => ROLES.find(([re]) => re.test(role.toLowerCase()))?.[1] ?? '';
export const whoIs = (p: Pick<Person, 'who' | 'role'>): Who => p.who || whoFrom(p.role) || 'other';

export interface AskFor { who: readonly Who[]; alum?: boolean; kind: Kind | ''; meeting: Meeting; seed: number | string; count?: number; /** Already asked. */ skip?: ReadonlySet<string> }
/** Five questions: most of them for the person they are meeting, one about this kind of firm, and one to end on. */
export function questionsFor(o: AskFor): Question[] {
  const rng = new Rng(o.seed), count = o.count ?? 5, fits = QUESTIONS.filter((x) => !o.skip?.has(x.ask) && (!x.only || x.only === o.meeting) && (!x.kinds || (!!o.kind && x.kinds.includes(o.kind))));
  const pool = (ok: (x: Question) => boolean) => rng.shuffle(fits.filter(ok)), mine = (o.who.length ? o.who : (['other'] as const)).map((w) => pool((x) => x.for.includes(w))), firm = pool((x) => x.for.includes('any') && !!x.kinds), any = pool((x) => x.for.includes('any') && !x.kinds), alum = o.alum ? pool((x) => x.for.includes('alum')) : [], last = pool((x) => x.for.includes('last'));
  const out: Question[] = [], take = (xs: Question[]) => { let x: Question | undefined; while ((x = xs.pop())) if (!out.includes(x)) { out.push(x); return true; } return false; };
  const end = count > 3 && last.length && !o.who.includes('recruiter') ? 1 : 0;
  for (let i = 0; out.length < count - end && i < 20; i++) {
    if (out.length < count - end) take(mine[i % mine.length]);
    if (i === 0 && out.length < count - end) take(alum);
    if (i === 1 && out.length < count - end) take(firm);
    if (i > mine.length && out.length < count - end) take(any);
  }
  if (end) take(last);
  return out;
}
