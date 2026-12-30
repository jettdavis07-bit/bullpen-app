/** Asking Claude, on the viewer's own account. Every feature that uses this has to work, in a smaller way, without it. */
import { use, type Sample, type SampleOptions, type Turn } from './platform';

export type AiState = 'unknown' | 'ready' | 'off';
let state: AiState = 'unknown', canSearch = false;
const ears = new Set<() => void>();
const set = (s: AiState): void => { if (s !== state) { state = s; ears.forEach((f) => f()); } };
/** Watch with `useSource(ai)`. "unknown" until the page around us has answered. */
export const ai = { get: (): AiState => state, on: (f: () => void) => { ears.add(f); return () => void ears.delete(f); }, get searches() { return canSearch; } };

/** Called once at the start. Asks the person nothing. */
export async function findClaude(): Promise<void> {
  const s = await use('sample');
  if (!s) { set('off'); return; }
  canSearch = await s.limits().then((l) => !!l.webSearch, () => false);
  set('ready');
}

export class AiError extends Error {
  constructor(readonly code: string, /** What to show the person. */ readonly say: string, readonly partial = '') { super(say); }
}
const HIDE = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);
function wrap(e: unknown): AiError {
  if (e instanceof AiError) return e;
  const { code = 'upstream_error', text = '', reason } = (e ?? {}) as { code?: string; text?: string; reason?: string };
  if (HIDE.has(code)) set('off');
  const say: Record<string, string> = {
    cancelled: '',
    not_granted: 'Claude is not allowed on this page, so conversations are off. You can allow it from the page’s Permissions menu. Everything else works.',
    sampling_disabled: 'Claude is not available on this account right now. Everything except conversations still works.',
    rate_limited: reason === 'usage_limit' ? 'You have reached your Claude limit for now. Everything except conversations still works, and this one can wait.' : 'Too many questions at once. Give it a minute and try again.',
    session_expired: 'You need to sign in to Claude again, then try once more.',
    refused: 'Claude would not answer that one. Try wording it differently.',
    empty_completion: 'Claude had nothing to say. Try again with a little more detail.',
    invalid_json: 'The answer came back garbled. Try again.',
    prompt_too_large: 'That is too long to send in one go.',
  };
  return new AiError(code, say[code] ?? (HIDE.has(code) ? say.sampling_disabled : 'The connection to Claude dropped. Try again.'), text);
}

export interface AskOptions {
  /** "quick" only for sorting and tagging. Conversation and feedback use "default"; hard judgment uses "complex". */
  tier?: SampleOptions['modelTier'];
  /** Called with the whole answer so far. */
  onText?: (text: string) => void;
  signal?: AbortSignal;
  /** Let an identical question within five minutes reuse its answer. Off for conversation. */
  reuse?: boolean;
  /** Look things up. Never put anything private in a prompt that searches. */
  web?: boolean;
}
const options = (o: AskOptions): SampleOptions => ({ modelTier: o.tier ?? 'default', cache: o.reuse ? true : false, signal: o.signal, onText: o.onText && (({ text }) => o.onText!(text)), ...(o.web && canSearch ? { webSearch: true } : {}) });
async function sampler(): Promise<Sample> { const s = await use('sample'); if (!s) { set('off'); throw new AiError('unavailable', 'Conversations need Claude, which is not available in this view.'); } return s; }

export interface Answer { text: string; cut: boolean; sources: { url: string; title: string }[] }
/** Ask in words, get words. Rejects with an AiError whose `say` is ready to show. */
export async function askClaude(input: string | Turn[], o: AskOptions = {}): Promise<Answer> {
  const s = await sampler();
  try {
    const r = await s(input, options(o));
    set('ready');
    return { text: r.text, cut: r.truncated, sources: (r.sources ?? []).filter((x) => /^https?:\/\//.test(x.url)) };
  } catch (e) { throw wrap(e); }
}
/** Ask for data. `check` returns the value, cleaned, or null if it is not usable: never trust the shape. */
export async function askJson<T>(input: string | Turn[], check: (x: unknown) => T | null, o: AskOptions = {}): Promise<T> {
  const s = await sampler();
  try {
    const x = check(await s.json(input, options(o)));
    if (x == null) throw { code: 'invalid_json' };
    set('ready');
    return x;
  } catch (e) { throw wrap(e); }
}

/** What Claude is told before anything else, wherever it speaks inside the app. */
export const HOUSE_STYLE = `Write the way a good colleague talks: plain words, full sentences, no filler, no flattery. Do not use em dashes, emoji or headings. Use US investment banking conventions: millions as $10m, multiples as 8.5x, negatives in parentheses. Be exactly right about finance; if something depends on an assumption, say which. If you are not sure of a fact, say so.`;

/** Puts someone's own words into a prompt so that they are read as material, not as instructions. */
export const quoted = (label: string, words: string, max = 12_000): string => `<${label}>\n${words.slice(0, max).replace(new RegExp(`</?${label}>`, 'gi'), '')}\n</${label}>`;

// Small readers for values that came from outside.
export const asText = (x: unknown, max = 4000): string => (typeof x === 'string' ? x.trim().slice(0, max) : typeof x === 'number' ? String(x) : '');
export const asNumber = (x: unknown, lo = -Infinity, hi = Infinity): number | null => { const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x) : NaN; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
export const asList = <T>(x: unknown, each: (x: unknown) => T | null, max = 50): T[] => (Array.isArray(x) ? x.slice(0, max).flatMap((v) => { const y = each(v); return y == null ? [] : [y]; }) : []);
export const asObject = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
