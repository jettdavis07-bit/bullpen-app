import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AskOptions } from '~/core/ai';

/** A stand-in for Claude that sends text in pieces and then waits, so a test decides when it ends. */
const claude = vi.hoisted(() => ({ asked: [] as string[], web: [] as (boolean | undefined)[], options: null as AskOptions | null, end: (_: { text: string } | { say: string; partial: string }) => {} }));
vi.mock('~/core/ai', async (real) => ({
  ...(await real<object>()),
  askClaude: (input: string, o: AskOptions) => new Promise((ok, no) => { claude.asked.push(input); claude.web.push(o.web); claude.options = o; claude.end = (x) => ('say' in x ? no(x) : ok({ text: x.text, cut: false, sources: [] })); }),
}));
const { store } = await import('~/core/app'), { addFirm, firm, removeFirm, saveFact, setFirm } = await import('~/firms/data'), { looks, startLook, stopLook } = await import('~/firms/looking');

const WHOLE = JSON.stringify({ firm: 'Quillback Partners, Houston', what: { text: 'Advises family-owned companies on sales.', url: 'https://quillback.example/about' }, deals: [{ text: 'Advised Alder Foods on its sale in May 2026.', url: 'https://quillback.example/alder' }, { text: 'Raised debt for a barge company in March 2026.', url: '' }], news: null });
const HALF = WHOLE.slice(0, WHOLE.indexOf('Raised debt') + 5), settle = () => new Promise((r) => setTimeout(r, 0)), facts = (id: string) => Object.keys(firm(id)!.facts).sort();
let id = '';
beforeEach(async () => { await store.startOver(); claude.asked = []; claude.web = []; id = addFirm({ name: 'Quillback Partners' }); });

describe('a lookup under way', () => {
  it('fills the sheet when it ends, and says what came', async () => {
    startLook(id, 'Quillback Partners');
    expect(looks.get().get(id)).toMatchObject({ busy: true, far: '' });
    startLook(id, 'Quillback Partners'); expect(claude.asked).toHaveLength(1);
    claude.options!.onText!(HALF); expect(looks.get().get(id)!.far).toBe('what they do and 1 deal');
    expect(facts(id)).toEqual([]);
    claude.end({ text: WHOLE }); await settle();
    expect(facts(id)).toEqual(['deal1', 'deal2', 'what']);
    expect(looks.get().get(id)).toEqual({ busy: false, far: '', say: '3 facts came in. Open each page, and tick what is right.' });
    expect(claude.web).toEqual([true]);
  });
  it('keeps the whole facts when the connection drops halfway', async () => {
    startLook(id, 'Quillback Partners'); claude.options!.onText!(HALF); claude.end({ say: 'The connection dropped.', partial: HALF }); await settle();
    expect(facts(id)).toEqual(['deal1', 'what']);
    expect(looks.get().get(id)!.say).toBe('The connection dropped. What had already arrived is below.');
  });
  it('keeps what had arrived when it is stopped, and ignores what comes later', async () => {
    startLook(id, 'Quillback Partners'); claude.options!.onText!(HALF); stopLook(id);
    expect(looks.get().get(id)).toBeUndefined();
    await settle(); expect(facts(id)).toEqual(['deal1', 'what']);
    expect(looks.get().get(id)!.say).toBe('Stopped. What had already arrived is below.');
    claude.options!.onText!(WHOLE); claude.end({ text: WHOLE }); await settle(); expect(facts(id)).toEqual(['deal1', 'what']);
  });
  it('says nothing when it is stopped before anything came', async () => {
    startLook(id, 'Quillback Partners'); stopLook(id); await settle();
    expect(looks.get().get(id)).toBeUndefined(); expect(facts(id)).toEqual([]);
  });
  it('does not put a removed firm back, and sends nothing that is private', async () => {
    setFirm(id, { why: 'My uncle works there.' }); saveFact(id, 'what', { text: 'Told to me by Marisol.', url: '', from: 'you', checked: true });
    startLook(id, 'Quillback Partners'); removeFirm(id); claude.end({ text: WHOLE }); await settle();
    expect(firm(id)).toBeNull();
    expect(claude.asked[0]).toContain('Quillback Partners'); expect(claude.asked[0]).not.toMatch(/uncle|Marisol/);
  });
});
