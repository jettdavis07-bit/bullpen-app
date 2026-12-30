/** Lookups under way. They live here and not on a screen, so leaving the page does not stop one. */
import { list } from '~/core/fmt';
import { lookUp, readFound } from './look';

export interface Look { busy: boolean; /** "what they do, 2 deals". */ far: string; say: string }
let now: ReadonlyMap<string, Look> = new Map();
const ears = new Set<() => void>(), stops = new Map<string, AbortController>();
const put = (id: string, x: Look | null): void => { const m = new Map(now); if (x) m.set(id, x); else m.delete(id); now = m; ears.forEach((f) => f()); };
export const looks = { get: () => now, on: (f: () => void) => { ears.add(f); return () => void ears.delete(f); } };

const farWords = (text: string): string => {
  const slots = readFound(text)?.facts.map((x) => x.slot) ?? [], deals = slots.filter((s) => s.startsWith('deal')).length;
  return list([slots.includes('what') ? 'what they do' : '', deals ? `${deals} deal${deals === 1 ? '' : 's'}` : '', slots.includes('news') ? 'some news' : ''].filter(Boolean));
};
export function startLook(id: string, name: string): void {
  if (now.get(id)?.busy) return;
  const stop = new AbortController();
  stops.set(id, stop);
  put(id, { busy: true, far: '', say: '' });
  let seen = 0;
  void lookUp(id, name, { signal: stop.signal, onText: (t) => { if (t.length - seen < 80 || stop.signal.aborted) return; seen = t.length; const far = farWords(t); if (far !== now.get(id)?.far) put(id, { busy: true, far, say: '' }); } })
    .then((r) => { if (stops.get(id) === stop && (!stop.signal.aborted || r.say)) put(id, { busy: false, far: '', say: r.say || (r.filled ? `${r.filled === 1 ? 'One fact' : `${r.filled} facts`} came in. Open each page, and tick what is right.` : '') }); });
}
export function stopLook(id: string): void { stops.get(id)?.abort(); put(id, null); }
