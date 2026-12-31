/**
 * What is half typed. It is on this device half a second after a change, and in the account a little later, so neither a page that is loaded
 * again nor a new version of the page underneath somebody wipes it. The question in the hall and the sums in a deal have a place of their own:
 * a session in between does not push them out.
 */
import { kit, store } from '~/core/app';
import type { Response } from '~/core/check';
import type { Draft as Task } from '~/core/exercise';

interface Draft { id: string; response: Response }
type Place = 'hall' | 'deal' | 'task';
const PLACES: readonly Place[] = ['hall', 'deal', 'task'], WAIT = 500;
const placeOf = (id: string): Place => (id.startsWith('hall') ? 'hall' : id.startsWith('deal-') ? 'deal' : 'task');
const isDraft = (x: unknown): x is Draft => { const d = x as Draft | null | undefined; return !!d && typeof d.id === 'string' && !!d.response && typeof d.response === 'object'; };

const saved = kit.record<Record<Place, Draft | null>>('draft', { hall: null, deal: null, task: null });
/** Changed, and not written yet. */
const waiting = new Map<Place, Draft | null>();
let timer: ReturnType<typeof setTimeout> | null = null, watching = false;
const current = (p: Place): Draft | null => { const d = waiting.has(p) ? waiting.get(p) : saved.get()[p]; return isDraft(d) ? d : null; };

function write(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!waiting.size) return;
  saved.set(JSON.parse(JSON.stringify(Object.fromEntries(waiting))) as Partial<Record<Place, Draft | null>>); // a field that is undefined would be refused by the account
  waiting.clear();
}
const leave = (): void => { if (waiting.size && document.visibilityState === 'hidden') { write(); void store.flush(); } }, gone = (): void => { if (waiting.size) { write(); void store.flush(true); } };

/** Keeps the answer so far. Null once it has been checked. */
export function keepDraft(id: string, response: Response | null): void {
  const p = placeOf(id);
  if (!response && current(p)?.id !== id) return;
  waiting.set(p, response ? { id, response } : null);
  timer ??= setTimeout(write, WAIT);
  if (watching || typeof document === 'undefined') return;
  watching = true;
  document.addEventListener('visibilitychange', leave);
  addEventListener('pagehide', gone);
}
/** The half-typed answer to this question, if there is one that still fits it. */
export function draftFor(id: string, task: Task): Response | null { const d = current(placeOf(id)); return d?.id === id && fits(task, d.response) ? d.response : null; }
/** The id of a kept answer that starts like this. */
export const draftId = (start: string): string | null => { const id = current(placeOf(start))?.id; return id?.startsWith(start) ? id : null; };

const texts = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string');
/** Places in a list of so many, each at most once unless it says otherwise. */
const places = (x: unknown, of: number, twice = false): x is (number | null)[] => Array.isArray(x) && x.every((v) => (twice && v === null) || (Number.isInteger(v) && v >= 0 && v < of)) && (twice || new Set(x).size === x.length);
/** The question may have been changed since, in a newer version of the app. */
function fits(t: Task, r: Response): boolean {
  if (t.kind !== r.kind) return false;
  switch (r.kind) {
    case 'number': case 'flow': case 'grid': return !!r.values && texts(Object.values(r.values));
    case 'choice': return t.kind === 'choice' && places(r.picked, t.options.length);
    case 'order': return t.kind === 'order' && places(r.order, t.items.length) && (!r.order.length || r.order.length === t.items.length);
    case 'match': return t.kind === 'match' && places(r.picks, t.pairs.length + (t.extra?.length ?? 0), true) && r.picks.length === t.pairs.length;
    case 'sort': return t.kind === 'sort' && Array.isArray(r.bins) && r.bins.length === t.cards.length && r.bins.every((b) => b === null || t.bins.some((x) => x.id === b));
    case 'recall': return typeof r.text === 'string' && texts(r.hit);
    case 'estimate': case 'word': return typeof r.value === 'string';
    case 'rapid': return t.kind === 'rapid' && texts(r.values) && r.values.length < t.items.length && Array.isArray(r.ms) && r.ms.length === r.values.length;
  }
}

/** For a new version of the page that takes this one's place while somebody is on it. */
export const draftNow = (): unknown => Object.fromEntries(PLACES.map((p) => [p, current(p)]));
export function putDraft(x: unknown): void {
  // The version before had one place, and handed over what was in it.
  for (const d of isDraft(x) ? [x] : x && typeof x === 'object' ? Object.values(x) : []) if (isDraft(d)) waiting.set(placeOf(d.id), d);
}
