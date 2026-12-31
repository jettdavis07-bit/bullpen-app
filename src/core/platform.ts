/**
 * The only file that knows about the page around us. `claude.use(name)` hands over a capability, or null where it cannot run,
 * sometimes after a minute. Nothing in the app waits for one: screens draw without it and light up when it arrives.
 */

export interface DbError { code: string; message?: string }
export interface DocSnap { id: string; exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
export interface QuerySnap { docs: DocSnap[]; docChanges(): { type: 'added' | 'modified' | 'removed'; doc: DocSnap }[]; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
export interface DocRef { get(): Promise<DocSnap>; set(data: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
export interface Db {
  doc(path: string): DocRef;
  collection(path: string): { doc(id?: string): DocRef; get(): Promise<QuerySnap>; onSnapshot(next: (s: QuerySnap) => void, error?: (e: DbError) => void): () => void };
}
export interface User { id(): Promise<string | null> }

export type Turn = { role: 'user' | 'assistant'; content: string };
export interface SampleOptions {
  onText?: (u: { text: string; delta: string }) => void;
  signal?: AbortSignal;
  modelTier?: 'quick' | 'default' | 'complex';
  cache?: boolean | { gcTime?: number; refresh?: boolean };
  webSearch?: boolean;
}
export interface SampleResult { text: string; truncated: boolean; sources?: { url: string; title: string }[] }
export interface Sample {
  (input: string | Turn[], options?: SampleOptions): Promise<SampleResult>;
  json<T = unknown>(input: string | Turn[], options?: SampleOptions): Promise<T>;
  limits(): Promise<{ maxPromptBytes: number; webSearch?: { maxSearches: number } }>;
}

export type VoiceName = 'buttery' | 'airy' | 'glassy' | 'rounded';
export interface SpeakLine { text: string; voice?: VoiceName; rate?: number; gapBeforeMs?: number; id?: string; language?: string }
export type SpeakState = 'idle' | 'starting' | 'speaking' | 'paused';
export interface Tts {
  speak(what: string | SpeakLine[], o?: { voice?: VoiceName; rate?: number; language?: string }): Promise<{ playedMs: number }>;
  add(what: string | SpeakLine[], o?: { voice?: VoiceName; rate?: number; language?: string }): Promise<{ playedMs: number }>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  setRate?(rate: number): Promise<void>;
  onState(h: (e: { state: SpeakState; reason?: string }) => void): () => void;
  onLine(h: (e: { line: number; id?: string }) => void): () => void;
  onPosition(h: (e: { ms: number; line: number; id?: string }) => void): () => void;
}
export type ListenState = 'idle' | 'starting' | 'listening' | 'finishing';
export interface Dictation {
  start(o?: { language?: string }): Promise<void>;
  stop(): Promise<void>;
  onPartial(h: (e: { text: string }) => void): () => void;
  onFinal(h: (e: { text: string }) => void): () => void;
  onState(h: (e: { state: ListenState; reason?: string }) => void): () => void;
}
export interface Downloads { save(r: { filename: string; data: string | Blob | ArrayBuffer | ArrayBufferView }): Promise<{ status: string }> }

interface Capabilities { db: Db; user: User; sample: Sample; tts: Tts; dictation: Dictation; downloads: Downloads }
interface ClaudeGlobal {
  use(name: string): Promise<unknown>;
  hot?: { data?: unknown; ready?: (start: (data?: unknown) => void) => void; snapshot?: (get: () => unknown) => void };
}
const claude = (): ClaudeGlobal | undefined => (globalThis as { claude?: ClaudeGlobal }).claude;

const asked = new Map<string, Promise<unknown>>();
/** The capability, or null. Asking twice costs nothing. */
export function use<K extends keyof Capabilities>(name: K): Promise<Capabilities[K] | null> {
  let p = asked.get(name);
  if (!p) {
    const c = claude();
    p = c?.use ? Promise.resolve().then(() => c.use(name)).then((x) => x ?? null, () => null) : Promise.resolve(null);
    asked.set(name, p);
  }
  return p as Promise<Capabilities[K] | null>;
}
/** For tests. */
export const forgetPlatform = (): void => asked.clear();

/** Is there a Claude around the page at all? False when the file is opened on its own. */
export const framed = (): boolean => !!claude()?.use;

/** Where the code behind this page lives, when whoever put the page online said so in its head. Null inside Claude, and on a computer of one's own. */
export function codeHome(): string | null {
  const at = framed() || typeof document === 'undefined' ? null : document.querySelector<HTMLMetaElement>('meta[name="code"]')?.content;
  return at && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(at) ? at : null;
}

/** Starts the app, with whatever it was doing when a newer version replaced the page underneath it. */
export function startWith(start: (data: unknown) => void): void {
  const hot = claude()?.hot;
  if (hot?.ready) hot.ready((data) => start(data ?? hot.data ?? null));
  else start(hot?.data ?? null);
}
export function onReload(get: () => unknown): void { claude()?.hot?.snapshot?.(get); }

/**
 * Asks the browser not to clear what is saved here. On a page of its own there is no account that has a second copy, and Safari
 * clears a page that nobody opened for a week. Most browsers decide without asking the person.
 */
export async function keepHere(): Promise<boolean> {
  const s = framed() || typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (!s?.persist || !s.persisted) return false;
  try { return (await s.persisted()) || (await s.persist()); } catch { return false; }
}

/** Offers a file. Says what happened: saved, the person said no, or it cannot be done here. */
export async function saveFile(filename: string, data: string | Blob | Uint8Array): Promise<'saved' | 'declined' | 'unavailable'> {
  const d = await use('downloads');
  if (!d) return browserSave(filename, data);
  try { await d.save({ filename, data }); return 'saved'; } catch (e) { return (e as { code?: string })?.code === 'declined' ? 'declined' : 'unavailable'; }
}
function browserSave(filename: string, data: string | Blob | Uint8Array): 'saved' | 'unavailable' {
  if (framed() || typeof document === 'undefined') return 'unavailable';
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data as BlobPart])), a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}

export async function copyText(s: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* some frames refuse; the old way still works there */ }
  const t = document.createElement('textarea');
  t.value = s; t.style.cssText = 'position:fixed;opacity:0;font-size:16px'; document.body.append(t); t.select();
  const ok = document.execCommand('copy');
  t.remove();
  return ok;
}
