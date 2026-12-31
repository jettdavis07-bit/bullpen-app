/** Half-written answers belong to this tab. A blocked storage API still leaves the in-memory draft. */
import { me, store } from '~/core/app';
import type { Response } from '~/core/check';

interface Draft { id: string; response: Response; owner: string; item?: string }
const key = 'bullpen.answer';
const owner = () => String(me.get().since) + '/' + store.draftOwner;
let now: Draft | null = null;
function load(): Draft | null {
  if (!now) {
    try {
      const d = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Draft | null;
      if (d && typeof d.id === 'string' && typeof d.response?.kind === 'string') now = d;
    } catch { /* Storage may be disabled. */ }
  }
  if (now && now.owner !== owner()) write(null);
  return now;
}
function write(draft: Draft | null): void {
  now = draft;
  try { if (draft) sessionStorage.setItem(key, JSON.stringify(draft)); else sessionStorage.removeItem(key); } catch { /* Memory only. */ }
}
store.on('control', () => { load(); });
export function keepDraft(id: string, response: Response | null, item?: string): void {
  if (response) write({ id, response, owner: owner(), item });
  else if (load()?.id === id) write(null);
}
export function draftFor(id: string, kind: Response['kind']): Response | null {
  const d = load();
  return d?.id === id && d.response.kind === kind ? d.response : null;
}
export function draftItem(id: string): string | undefined { const d = load(); return d?.id === id ? d.item : undefined; }
export const draftNow = (): unknown => load();
export function putDraft(x: unknown): void {
  const d = x as Draft | null;
  if (d && typeof d.id === 'string' && typeof d.response?.kind === 'string') write({ ...d, owner: d.owner ?? owner() });
}
