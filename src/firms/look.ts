/**
 * Looks a firm up on the web with Claude. The question holds the name of the firm and nothing else: not who is asking, nor anyone they
 * have met there. What comes back is treated as text from a stranger: read as data, cut short, and marked as unchecked.
 */
import { askClaude, asText, asList, asObject, HOUSE_STYLE, quoted, type Answer } from '~/core/ai';
import { kit } from '~/core/app';
import { cellsOf, readFirm, saveFact, setFirm, SLOTS, type Fact, type Firm, type Slot } from './data';
import { https, site } from './links';

export const lookupPrompt = (name: string): string => `${HOUSE_STYLE}

Look up public facts about one investment bank, advisory firm or fund. This is its name:
${quoted('firm', name, 120)}

Search the web. Then answer with JSON and nothing else, in this shape:
{"firm": "", "what": {"text": "", "url": ""}, "deals": [{"text": "", "url": ""}], "news": {"text": "", "url": ""}}

- "firm": the full name and city of the firm you found, so the reader can see whether it is the right one. If you cannot find it, or several firms have this name and nothing tells them apart, say that here and leave the rest empty.
- "what": two sentences on what the firm does: its clients, its kind of work, its industries, and how big it is if a page says so.
- "deals": up to three deals the firm worked on, the newest first. One sentence each: who bought or raised what, which side the firm was on, the month and year, and the price only if the page gives it.
- "news": one recent thing about the firm that is worth knowing, or empty.
- "url": the https address of the page where you read it. Prefer the firm's own site and its press releases. Give only pages you opened.
- Leave out whatever you did not find on a page. An empty field is better than a guess.`;

export interface Found { firm: string; facts: { slot: Slot; text: string; url: string }[] }

/** The first {...} in a text. When the answer stopped halfway, everything that was finished before that point is kept. */
export function rescue(text: string): unknown {
  const s = text.slice(Math.max(0, text.indexOf('{')));
  if (!s.startsWith('{')) return null;
  const open: string[] = [], ends: { at: number; close: string }[] = [];
  let word = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (word) { if (c === '\\') i++; else if (c === '"') { word = false; ends.push({ at: i + 1, close: [...open].reverse().join('') }); } continue; }
    if (c === '"') word = true;
    else if (c === '{' || c === '[') open.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') { open.pop(); ends.push({ at: i + 1, close: [...open].reverse().join('') }); if (!open.length) break; }
  }
  for (const e of ends.reverse().slice(0, 400)) { try { return JSON.parse(s.slice(0, e.at) + e.close); } catch { /* cut a little earlier */ } }
  return null;
}

/** Text from outside: one paragraph, no markup, no footnote marks. */
const clean = (x: unknown, max: number): string => asText(x, 4000).replace(/<[^>]*>/g, '').replace(/\[(\d+|source|citation)[^\]]*\]/gi, '').replace(/[*_`#]+/g, '').replace(/\s*[—–]\s*(?=\D)/g, ', ').replace(/\s+/g, ' ').trim().slice(0, max).trim();

export function readFound(text: string, sources: Answer['sources'] = []): Found | null {
  const x = asObject(rescue(text));
  if (!x) return null;
  const seen = new Set(sources.map((s) => site(s.url)).filter(Boolean));
  const fact = (v: unknown): { text: string; url: string } | null => {
    const o = asObject(v), words = clean(o ? o.text : v, 420), url = o ? https(asText(o.url, 600)) ?? '' : '';
    if (words.length < 12 || /^(n\/?a|none|unknown|not found|empty)\b/i.test(words)) return null;
    // A page on a site that the search never opened may not exist.
    return { text: words, url: url && seen.size && !seen.has(site(url)) ? '' : url };
  };
  const what = fact(x.what), deals = asList(x.deals, fact, 3), news = fact(x.news);
  return { firm: clean(x.firm, 200), facts: [...(what ? [{ slot: 'what' as Slot, ...what }] : []), ...deals.map((d, i) => ({ slot: (['deal1', 'deal2', 'deal3'] as Slot[])[i], ...d })), ...(news ? [{ slot: 'news' as Slot, ...news }] : [])] };
}

/** Where each fact goes. What the person wrote or ticked stays, and a deal takes the first place that is free. */
export function places(f: Pick<Firm, 'facts'>, found: Found): { slot: Slot; fact: Fact }[] {
  const free = (s: Slot) => { const x = f.facts[s]; return !x || (x.from === 'claude' && !x.checked); }, kept = SLOTS.flatMap((s) => (free(s) ? [] : [f.facts[s]!.text.toLowerCase()])), deals = (['deal1', 'deal2', 'deal3'] as Slot[]).filter(free);
  return found.facts.flatMap(({ slot, text, url }) => {
    if (kept.includes(text.toLowerCase())) return [];
    const at = slot.startsWith('deal') ? deals.shift() : free(slot) ? slot : undefined;
    return at ? [{ slot: at, fact: { text, url, from: 'claude' as const, checked: false } }] : [];
  });
}

/** Whether the person has been told, once, that the firm's name goes to a web search. */
export const told = kit.record<{ yes: boolean }>('lookup', { yes: false });
/** Looks a firm up and fills in what is free. Whatever arrived before a failure is kept. Returns how many facts came in, and what to say. */
export async function lookUp(id: string, name: string, o: { signal?: AbortSignal; onText?: (t: string) => void } = {}): Promise<{ filled: number; found: string; say: string }> {
  told.set({ yes: true });
  let text = '', sources: Answer['sources'] = [], say = '';
  // Stop means now, however long the other end takes to notice.
  const stopped = new Promise<never>((_, no) => o.signal?.addEventListener('abort', () => no(new Error('stopped')), { once: true }));
  try {
    const a = await Promise.race([askClaude(lookupPrompt(name), { web: true, signal: o.signal, onText: (t) => { if (o.signal?.aborted) return; text = t; o.onText?.(t); } }), stopped]);
    text = a.text; sources = a.sources;
    if (a.cut) say = 'The answer stopped early, so some of it may be missing.';
  } catch (e) {
    const x = e as { say?: string; partial?: string };
    text = x.partial || text;
    say = o.signal?.aborted ? 'Stopped.' : x.say ?? 'The lookup did not work. Try again.';
  }
  const f = readFirm(id, cellsOf(id)), found = readFound(text, sources);
  if (!f) return { filled: 0, found: '', say: '' };
  const put = found ? places(f, found) : [];
  for (const p of put) saveFact(id, p.slot, p.fact);
  if (found?.firm) setFirm(id, { found: found.firm });
  if (put.length) return { filled: put.length, found: found?.firm ?? '', say: say ? `${say} What had already arrived is below.` : '' };
  if (o.signal?.aborted) return { filled: 0, found: '', say: '' };
  return { filled: 0, found: found?.firm ?? '', say: say || (found?.firm ? `Nothing new came back. It looked for: ${found.firm}` : 'Nothing came back that could be used. Try again, or look at the firm’s own site.') };
}
/** Takes out what the lookup brought in and nobody has checked: it was about another firm. */
export function dropUnchecked(f: Firm): () => void {
  const gone = SLOTS.flatMap((s) => { const x = f.facts[s]; return x && x.from === 'claude' && !x.checked ? [[s, x] as const] : []; });
  for (const [s] of gone) saveFact(f.id, s, null);
  setFirm(f.id, { found: '' });
  return () => { for (const [s, x] of gone) saveFact(f.id, s, x); setFirm(f.id, { found: f.found }); };
}
