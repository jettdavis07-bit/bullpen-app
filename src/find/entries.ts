/** Everything in Bullpen that has a name, and which of it somebody means by what they typed. */
import type { CatalogItem } from '~/core/catalog';
import type { Rich } from '~/core/exercise';
import { closeness, holds, wordsOf } from '~/core/find';
import { go } from '~/core/router';
import { ALL_SKILLS, slug, topic, topicOf } from '~/core/skills';
import type { Term } from '~/content/glossary';

export type Kind = 'word' | 'page' | 'skill' | 'lesson' | 'model' | 'deal' | 'firm' | 'drill' | 'question';
export const KIND: Record<Kind, string> = { word: 'Word', page: 'Page', skill: 'Topic', lesson: 'Lesson', model: 'Model', deal: 'Deal', firm: 'Firm', drill: 'Drill', question: 'Question' };

export interface Entry {
  /** One of a kind: "word:net-debt". */
  id: string;
  kind: Kind;
  name: string;
  /** Shown under the name. */
  note?: Rich;
  /** Other things people type when they mean this. */
  also?: readonly string[];
  open(): void;
}

const PAGES: readonly [name: string, note: string, also: readonly string[], screen: string, arg?: string][] = [
  ['Today', 'Your warm-up, and what is coming up', ['home', 'start', 'warm up'], 'today'],
  ['Practice', 'Every topic, drill and question', ['drills', 'topics', 'study', 'learn'], 'practice'],
  ['Lessons', 'Every lesson, in the order to take them', ['learn', 'course', 'teach me'], 'lesson'],
  ['Models', 'Build them yourself in a spreadsheet, with a check at every step', ['excel', 'spreadsheet', 'modeling test', 'financial modeling', 'build a model'], 'models'],
  ['Deals', 'Sell a company, from the first call to the day the money arrives', ['deal simulator', 'simulation', 'sell a company', 'run a sale', 'sell side', 'case study'], 'deals'],
  ['The keyboard', 'Excel without the mouse: missions, quick keys, and every shortcut', ['shortcuts', 'excel shortcuts', 'keyboard shortcuts', 'keys', 'hotkeys', 'no mouse'], 'keys'],
  ['Words', 'Every term, with an example', ['glossary', 'dictionary', 'definitions', 'vocabulary', 'flash cards'], 'words'],
  ['Today’s puzzle', 'Two to four minutes, different every day', ['game', 'daily puzzle'], 'puzzle'],
  ['Interviews', 'Practice interviews, the camera, and a full superday', ['mock interview', 'practice interview', 'superday', 'camera', 'video interview'], 'interviews'],
  ['Your stories', 'What you say when they ask about you', ['behavioral questions', 'tell me about yourself', 'tell me about a time', 'walk me through your resume', 'leadership', 'weakness'], 'stories'],
  ['Firms', 'Where you are applying, who you know, and what is next', ['banks', 'applications', 'pipeline', 'networking', 'contacts', 'calls'], 'firms'],
  ['Bring in a list of firms', 'Paste it from a spreadsheet', ['import', 'csv', 'paste firms'], 'bring'],
  ['Progress', 'How you stand, week by week', ['stats', 'score', 'how am i doing', 'ready', 'shelf'], 'progress'],
  ['What you got wrong', 'Every miss that has not gone right since', ['mistakes', 'missed', 'errors', 'wrong answers'], 'missed'],
  ['Preferences', 'Your name, the voice, light or dark, and your data', ['settings', 'dark mode', 'theme', 'voice', 'sound', 'download my data', 'start over'], 'preferences'],
];
export const pages: readonly Entry[] = PAGES.map(([name, note, also, screen, arg]) => ({ id: `page:${screen}${arg ?? ''}`, kind: 'page', name, note, also, open: () => go(screen, arg) }));

export const skills: readonly Entry[] = ALL_SKILLS.map((s) => ({ id: `skill:${s.id}`, kind: 'skill', name: s.name, note: s.can, open: () => go('skill', slug(s.id)) }));

/** Lessons are often asked for by the topic, so that counts as another name. */
export const lessons = (list: readonly { id: string; title: string; blurb: string }[]): Entry[] => list.map((l) => ({ id: `lesson:${l.id}`, kind: 'lesson', name: l.title, note: l.blurb, also: [`${ALL_SKILLS.find((s) => s.id === l.id)?.name ?? ''} lesson`], open: () => go('lesson', slug(l.id as never)) }));

/** "acct.five-years" is `#model-acct-five-years`. */
export const models = (list: readonly { id: string; title: string; blurb: string; kind: 'lab' | 'test' | 'fix' }[]): Entry[] => list.map((m) => ({ id: `model:${m.id}`, kind: 'model', name: m.title, note: m.blurb, also: m.kind === 'test' ? ['modeling test'] : m.kind === 'fix' ? ['find the mistakes'] : [], open: () => go('model', m.id.replace('.', '-')) }));

/** A deal is also found by the name of its company. */
export const deals = (list: readonly { id: string; title: string; hook: string; company: string }[]): Entry[] => list.map((d) => ({ id: `deal:${d.id}`, kind: 'deal', name: d.title, note: d.hook, also: [d.company], open: () => go('deal', d.id) }));

export const words = (terms: readonly Term[]): Entry[] => terms.map((t) => ({ id: `word:${t.id}`, kind: 'word', name: t.name, note: t.def, also: t.aka, open: () => go('words', t.id) }));

/** A drill comes in up to three levels and is listed once. `start` opens a session with one item. */
export function practice(catalog: readonly CatalogItem[], start: (item: CatalogItem) => void): Entry[] {
  const drills = new Map<string, CatalogItem>();
  for (const c of catalog) { const id = c.item.replace(/:\d$/, ''); if (c.type === 'drill' && !drills.has(id)) drills.set(id, c); }
  const of = (c: CatalogItem): string => topic(topicOf(c.skills[0])).name;
  return [
    ...[...drills].map(([id, c]): Entry => ({ id: `drill:${id}`, kind: 'drill', name: c.name, note: of(c), open: () => start(c) })),
    ...catalog.filter((c) => c.type === 'question').map((c): Entry => ({ id: `question:${c.item}`, kind: 'question', name: c.name, note: of(c), open: () => start(c) })),
  ];
}

/** At most this many of one kind, so that forty questions with "debt" in them do not push out the word itself. */
const MOST: Record<Kind, number> = { word: 4, page: 3, skill: 3, lesson: 2, model: 3, deal: 2, firm: 4, drill: 3, question: 5 };

/** What fits best, best first. A question is found by the words in it, everything else by its name. */
export function look(all: readonly Entry[], query: string, max = 18): Entry[] {
  const typed = wordsOf(query);
  if (!typed.length) return [];
  const scored = all.map((e, i) => {
    if (e.kind === 'question') { const h = holds(typed, e.name); return { e, i, s: h >= 0.72 ? 58 * h : 0 }; }
    const named = Math.max(closeness(typed, e.name), ...(e.also ?? []).map((a) => closeness(typed, a) - 2));
    // Names come first, but what a page or a topic says about itself can still bring it up.
    const said = named < 45 && typed.length > 1 && (e.kind === 'skill' || e.kind === 'page' || e.kind === 'lesson' || e.kind === 'model' || e.kind === 'deal') ? 44 * holds(typed, `${e.name} ${e.note ?? ''}`) : 0;
    return { e, i, s: Math.max(named >= 45 ? named : 0, said >= 38 ? said : 0) };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || ORDER.indexOf(a.e.kind) - ORDER.indexOf(b.e.kind) || a.i - b.i);
  const count: Partial<Record<Kind, number>> = {}, out: Entry[] = [];
  for (const { e } of scored) {
    if ((count[e.kind] = (count[e.kind] ?? 0) + 1) > MOST[e.kind]) continue;
    out.push(e);
    if (out.length === max) break;
  }
  return out;
}
/** Which comes first when two fit equally well. */
const ORDER: readonly Kind[] = ['page', 'firm', 'word', 'skill', 'lesson', 'model', 'deal', 'drill', 'question'];
