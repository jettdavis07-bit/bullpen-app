/** What is half typed, so a new version of the page that loads underneath someone does not wipe it. */
import type { Response } from '~/core/check';

interface Draft { id: string; response: Response }
let now: Draft | null = null;
export const keepDraft = (id: string, response: Response | null): void => { now = response ? { id, response } : null; };
/** The half-typed answer to this question, if there is one of the same kind. */
export const draftFor = (id: string, kind: Response['kind']): Response | null => (now?.id === id && now.response.kind === kind ? now.response : null);
export const draftNow = (): unknown => now;
export function putDraft(x: unknown): void {
  const d = x as Draft | null;
  if (d && typeof d.id === 'string' && d.response && typeof d.response === 'object') now = d;
}
