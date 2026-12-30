/** The person's own stories and their "tell me about yourself". Both are written under Interviews and only read here, so any part of them may be missing. */
import { kit } from '~/core/app';
import type { Json } from '~/core/store';

export interface Story { id: string; title: string; /** The first line or so. */ line: string; /** What it shows: "leadership", "a mistake". */ shows: string[] }
const shelf = kit.shelf<Record<string, Json>>('stories');
export const storiesSource = { get: shelf.get, on: shelf.on };
const pitch = kit.record<{ story: string[] }>('pitch', { story: [] });
export const pitchSource = { get: pitch.get, on: pitch.on };

const words = (x: unknown): string => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');
const NAMES = ['title', 'name'], BODY = ['what', 'task', 'did', 'result', 'learned'], TAGS = ['themes'], SAYS: Record<string, string> = { mistake: 'a mistake', ethics: 'doing right', failure: 'something that failed' };
export function readStory(id: string, x: unknown): Story | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>, first = (keys: string[]) => keys.map((k) => words(o[k])).find(Boolean) ?? '';
  const line = first(BODY) || Object.entries(o).filter(([k]) => !NAMES.includes(k)).map(([, v]) => words(v)).filter((v) => v.length > 20)[0] || '', title = first(NAMES) || line.split(/(?<=[.!?])\s/)[0].slice(0, 80);
  if (!title) return null;
  return { id, title, line: line === title ? '' : line.length > 180 ? `${line.slice(0, 177).replace(/\s+\S*$/, '')}...` : line, shows: TAGS.flatMap((k) => (Array.isArray(o[k]) ? (o[k] as unknown[]).map(words) : typeof o[k] === 'string' ? [words(o[k])] : [])).filter(Boolean).slice(0, 4).map((t) => SAYS[t] ?? t) };
}
/** The four short parts they built, read as one. Empty until they have. */
export const builtOpening = (): string => { const x: unknown = pitch.get().story; return Array.isArray(x) ? x.map(words).filter(Boolean).join(' ') : ''; };
export const stories = (): Story[] => [...shelf.get()].flatMap(([id, x]) => readStory(id, x) ?? []);
