/**
 * A pretend claude.ai around the page, for looking at screens in a real browser: an account to save to, Claude, a voice, a microphone and files.
 *
 *   import { chromium } from 'playwright';
 *   import { fakeClaude } from '../helpers/claude.mjs';
 *   await page.addInitScript(fakeClaude, { replies: ['Fine. Why banking?'] });
 *
 * In the page, `window.__fake` then has:
 *   asked   every prompt sent to Claude, as text
 *   said    every line read aloud
 *   saved   every file offered: { filename, text }
 *   replies what Claude answers, in order; the last one repeats. Push more, or set `reply` to a function of the prompt.
 *   hear(words)   the microphone picks up these words
 * Leave out what should be missing: { claude: false }, { voice: false }, { mic: false }, { db: false }.
 * It runs inside the page, so it cannot use anything from outside itself.
 */
export function fakeClaude(o = {}) {
  const fake = (window.__fake = { asked: [], said: [], saved: [], replies: [...(o.replies ?? ['That is a fair answer. What would change your mind?'])], reply: null, pace: o.pace ?? 0, hear: () => {} });
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  // Storage that survives a reload, like the real one.
  const KEY = 'fake-account', docs = new Map(Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}'))), ears = new Set();
  const keep = () => { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(docs))); for (const e of [...ears]) queueMicrotask(e); };
  const snap = (path) => ({ id: path.split('/').pop(), exists: docs.has(path), data: () => docs.get(path), metadata: { fromCache: false, hasPendingWrites: false } });
  const doc = (path) => ({ get: async () => snap(path), set: async (x) => { docs.set(path, JSON.parse(JSON.stringify(x))); keep(); }, delete: async () => { docs.delete(path); keep(); } });
  const collection = (col) => {
    const mine = () => [...docs.keys()].filter((p) => p.startsWith(col + '/') || p.startsWith('data/users/'));
    const all = (changes) => ({ docs: mine().map(snap), docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } });
    return {
      doc: (id) => doc(`${col}/${id ?? Math.random().toString(36).slice(2)}`), get: async () => all([]),
      onSnapshot(next) { let seen = new Set(); const send = () => { const now = mine(), changes = now.map((p) => ({ type: seen.has(p) ? 'modified' : 'added', doc: snap(p) })); seen = new Set(now); next(all(changes)); }; ears.add(send); queueMicrotask(send); return () => ears.delete(send); },
    };
  };

  const words = (input) => (typeof input === 'string' ? input : input.map((t) => `${t.role}: ${t.content}`).join('\n'));
  const answer = async (input, opt = {}) => {
    const prompt = words(input);
    fake.asked.push(prompt);
    const full = String(fake.reply ? fake.reply(prompt) : fake.replies.length > 1 ? fake.replies.shift() : (fake.replies[0] ?? ''));
    if (opt.onText) for (let i = 0, n = 12; i < full.length; i += n) { if (opt.signal?.aborted) throw { code: 'cancelled', text: full.slice(0, i) }; opt.onText({ text: full.slice(0, i + n), delta: full.slice(i, i + n) }); await wait(fake.pace); }
    if (opt.signal?.aborted) throw { code: 'cancelled', text: '' };
    return full;
  };
  const sample = Object.assign(async (input, opt) => ({ text: await answer(input, opt), truncated: false, sources: opt?.webSearch ? [{ url: 'https://example.com/news', title: 'An example source' }] : [] }), {
    json: async (input, opt) => { const t = await answer(input, opt); try { return JSON.parse(t); } catch { throw { code: 'invalid_json', text: t }; } },
    limits: async () => ({ maxPromptBytes: 200000, webSearch: { maxSearches: 5 } }),
  });

  let stopTalking = () => {};
  const on = () => { const fs = new Set(); return { add: (f) => { fs.add(f); return () => fs.delete(f); }, fire: (x) => fs.forEach((f) => f(x)) }; };
  const talkState = on(), talkLine = on(), talkPos = on();
  const speak = async (what) => {
    const lines = typeof what === 'string' ? [{ text: what }] : what;
    let live = true;
    stopTalking(); stopTalking = () => { live = false; };
    talkState.fire({ state: 'speaking' });
    for (const [i, l] of lines.entries()) { if (!live) break; fake.said.push(l.text); talkLine.fire({ line: i, id: l.id }); await wait(o.speech ?? 30); }
    talkState.fire({ state: 'idle' });
    if (!live) throw { code: 'stopped' };
    return { playedMs: 30 * lines.length };
  };
  const tts = { speak, add: speak, stop: async () => stopTalking(), pause: async () => {}, resume: async () => {}, onState: talkState.add, onLine: talkLine.add, onPosition: talkPos.add };

  const partial = on(), final = on(), micState = on();
  let open = false;
  fake.hear = (w) => { if (open) { partial.fire({ text: w }); final.fire({ text: w }); } };
  const dictation = { start: async () => { open = true; micState.fire({ state: 'listening' }); }, stop: async () => { open = false; micState.fire({ state: 'idle' }); }, onPartial: partial.add, onFinal: final.add, onState: micState.add };

  const has = {
    db: o.db === false ? null : { doc, collection }, user: { id: async () => 'someone' }, sample: o.claude === false ? null : sample, tts: o.voice === false ? null : tts, dictation: o.mic === false ? null : dictation,
    downloads: { save: async ({ filename, data }) => { fake.saved.push({ filename, text: typeof data === 'string' ? data : `[${data.size ?? data.byteLength} bytes]` }); return { status: 'saved' }; } },
  };
  window.claude = { use: async (name) => has[name] ?? null };
}
