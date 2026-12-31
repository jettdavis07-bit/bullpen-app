/** The person's own true stories, the two pitches everyone needs, and what the grid of stories against questions shows. */
import { kit } from '~/core/app';
import type { Rng } from '~/core/rng';
import { numbersIn } from './heard';
import { countWords } from './marks';
import { BEHAVE, isTheme, THEMES, type Theme } from './own';

// ------------------------------------------------------------------------------------------------ stories

export interface Story {
  title: string;
  /** In their own words, one part each. */
  what: string;
  task: string;
  did: string;
  result: string;
  learned: string;
  /** What it can be used to show. */
  themes: Theme[];
  at: number;
  /** The last few times it was told out loud: when, and how many seconds it took. */
  told?: { at: number; seconds: number; words: number }[];
}
export type Part = 'what' | 'task' | 'did' | 'result' | 'learned';
export const PARTS: readonly { id: Part; name: string; ask: string; hint: string; /** About how many words of the 90 seconds it should get. */ words: number }[] = [
  { id: 'what', name: 'What happened', ask: 'Where were you, and what was going on?', hint: 'Two sentences. Enough that a stranger can picture it.', words: 40 },
  { id: 'task', name: 'What you had to do', ask: 'What was yours to sort out?', hint: 'One sentence. Say what would have gone wrong if nobody did anything.', words: 25 },
  { id: 'did', name: 'What you did', ask: 'What did you do, step by step?', hint: 'The longest part. Start each step with "I".', words: 90 },
  { id: 'result', name: 'How it ended', ask: 'What happened because of it?', hint: 'A number or a fact. "It went well" is not one.', words: 35 },
  { id: 'learned', name: 'What you learned', ask: 'What do you do differently now?', hint: 'One sentence you would say to a friend.', words: 25 },
];
/** Each part is kept on its own, so that one can be written on the phone and another on the laptop. */
export const stories = kit.folder<Story>('story');
export const EMPTY: Story = { title: '', what: '', task: '', did: '', result: '', learned: '', themes: [], at: 0 };

/** Anything from the shelf, made safe to use: another version of the app, or a hand, may have left parts out. */
export function readStory(x: Partial<Record<keyof Story, unknown>> | undefined): Story {
  const s = (k: Part | 'title'): string => (typeof x?.[k] === 'string' ? (x[k] as string) : ''), told = Array.isArray(x?.told) ? (x.told as Story['told']) : undefined;
  return { title: s('title'), what: s('what'), task: s('task'), did: s('did'), result: s('result'), learned: s('learned'), themes: Array.isArray(x?.themes) ? x.themes.filter(isTheme) : [], at: typeof x?.at === 'number' ? x.at : 0, ...(told ? { told } : {}) };
}
export const allStories = (): (Story & { id: string })[] => stories.all().map((s) => ({ ...readStory(s), id: s.id })).sort((a, b) => a.at - b.at);
export const wholeStory = (s: Story): string => PARTS.map((p) => s[p.id].trim()).filter(Boolean).join(' ');
export const storyWords = (s: Story): number => countWords(wholeStory(s));
export const missingParts = (s: Story): Part[] => PARTS.filter((p) => countWords(s[p.id]) < 4).map((p) => p.id);
export const isReady = (s: Story): boolean => !!s.title.trim() && missingParts(s).length === 0;

/** 90 seconds at an easy pace of about 150 words a minute. */
export const WORDS_90 = 225;
export type Fit = 'short' | 'right' | 'long';
export const fits = (words: number): Fit => (words < 170 ? 'short' : words > 250 ? 'long' : 'right');
export const secondsFor = (words: number): number => Math.round((words / 150) * 60);

export interface Gap { id: Theme; name: string; stories: string[] }
/** The grid, by column: which stories can answer each kind of question. */
export const grid = (xs: readonly (Story & { id: string })[]): Gap[] => THEMES.map((t) => ({ id: t.id, name: t.name, stories: xs.filter((s) => s.themes.includes(t.id)).map((s) => s.id) }));
export const gaps = (xs: readonly (Story & { id: string })[]): Gap[] => grid(xs).filter((g) => !g.stories.length);

/** The person's own story for a kind of question, the readiest first. */
export function storyFor(theme: string | undefined, xs = allStories()): (Story & { id: string }) | null {
  if (!theme) return null;
  return xs.filter((s) => s.themes.includes(theme as Theme) && storyWords(s) > 15).sort((a, b) => missingParts(a).length - missingParts(b).length)[0] ?? null;
}

/** What is missing from a story, as someone listening would ask it. Found by us, so it works without Claude. */
export function holes(s: Story): string[] {
  const out: string[] = [], did = s.did.toLowerCase(), i = did.match(/\b(i|i['’](m|d|ve|ll)|my)\b/g)?.length ?? 0, we = did.match(/\b(we|our|us|we['’](re|d|ve|ll))\b/g)?.length ?? 0;
  if (countWords(s.what) < 8) out.push('Where were you, and who else was there? A stranger needs two sentences to picture it.');
  if (countWords(s.did) < 25) out.push('What did you do, step by step? This part should be the longest, and right now it is short.');
  else if (we > i) out.push('What did you do yourself? This part says "we" more often than "I".');
  if (countWords(s.result) < 5) out.push('How did it end? Without an ending, it is only a situation.');
  else if (!numbersIn(s.result).length && !/\d|\b(won|lost|first|second|third|half|twice|double|passed|failed|every|none|all|hired|promoted|kept|saved|[a-d] (?:plus|minus))\b|\b[A-D][+-]/i.test(s.result)) out.push('Is there a number or a fact that shows how it ended? How many, how much, how long?');
  if (countWords(s.learned) < 5) out.push('What do you do differently because of it?');
  if (storyWords(s) > 260) out.push(`It is about ${storyWords(s)} words, close to ${Math.round(secondsFor(storyWords(s)) / 10) * 10} seconds. Which part could a listener do without?`);
  return out;
}

/** A question to practice a story on: one whose answer is on the shelf when there is one, and now and then one that is not. */
export function practiceTheme(xs: readonly (Story & { id: string })[], rng: Rng, last?: Theme): Theme {
  const have = grid(xs).filter((g) => g.stories.length && g.id !== last), open = grid(xs).filter((g) => g.id !== last);
  return rng.pick(have.length && rng.chance(0.8) ? have : open).id;
}
export const questionFor = (t: Theme) => BEHAVE[t];

// ------------------------------------------------------------------------------------------------ the two pitches

export type PitchId = 'story' | 'why';
export interface Pitches { story: string[]; why: string[] }
/** Kept as four parts each, in their words. */
export const pitch = kit.record<Pitches>('pitch', { story: ['', '', '', ''], why: ['', '', '', ''] });
export const PITCHES: Record<PitchId, { name: string; ask: string; parts: { name: string; hint: string; words: number }[] }> = {
  story: {
    name: 'Tell me about yourself', ask: 'So, tell me about yourself.',
    parts: [
      { name: 'Where you start', hint: 'Where you are from or what you study, and one detail that is only true of you.', words: 45 },
      { name: 'What turned you to finance', hint: 'Something that really happened. A moment is easier to believe than an interest.', words: 65 },
      { name: 'What you did about it', hint: 'One or two things you did, with a number or a name that proves it.', words: 75 },
      { name: 'Why you are in this room', hint: 'What you want next, and why it is this job.', words: 40 },
    ],
  },
  why: {
    name: 'Why banking', ask: 'Why do you want to do investment banking?',
    parts: [
      { name: 'What pulled you in', hint: 'The first time a deal, a price or a company made you curious.', words: 60 },
      { name: 'What you know about the work', hint: 'What analysts really do all day, and who told you.', words: 55 },
      { name: 'What you want to get good at', hint: 'One or two skills, and why this is where you learn them.', words: 60 },
      { name: 'Why here, and why now', hint: 'The kind of bank, the city or the industry, and a reason for each.', words: 50 },
    ],
  },
};
export const pitchParts = (p: Pitches, id: PitchId): string[] => { const x = p[id]; return Array.from({ length: 4 }, (_, i) => (Array.isArray(x) && typeof x[i] === 'string' ? x[i] : '')); };
export const pitchText = (p: Pitches, id: PitchId): string => pitchParts(p, id).map((x) => x.trim()).filter(Boolean).join(' ');
/** What they have written down that belongs to this question, if anything. */
export function preparedFor(item: { slot: string; ask: string; theme?: string }): string {
  if (item.slot === 'story') { const s = storyFor(item.theme); return s ? `${s.title}. ${wholeStory(s)}` : ''; }
  if (item.slot === 'open') return pitchText(pitch.get(), 'story');
  return item.slot === 'why' && /why.*bank/i.test(item.ask) ? pitchText(pitch.get(), 'why') : '';
}
