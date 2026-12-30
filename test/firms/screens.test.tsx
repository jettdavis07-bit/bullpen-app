// @vitest-environment happy-dom
/** Every firm screen, opened with nothing in it, with only a name in it and with twenty firms in it, and then used the way a person would. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import type { ComponentChildren, FunctionComponent } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AskOptions } from '~/core/ai';
import { dates, me, setCatalog, store } from '~/core/app';
import { go } from '~/core/router';
import { addDays, setClock, today } from '~/core/time';
import { running } from '~/practice/run';
import { Dialogs, Toasts } from '~/ui/dialogs';
import { Bring } from '~/firms/Bring';
import { addFirm, datesOf, firm, firms, KINDS, saveDate, saveFact, savePerson, saveTalk, setFirm, STAGES, writeCells } from '~/firms/data';
import { Day } from '~/firms/Day';
import { FirmPage } from '~/firms/Firm';
import { Firms } from '~/firms/Firms';
import { PersonPage } from '~/firms/Person';
import { PrepPage } from '~/firms/Prep';
import { screens as firmScreens } from '~/firms/screens';
import { LISTS } from '~/firms/season';
import { screens as interviewScreens } from '~/interview/screens';
import { EMPTY, pitch, stories } from '~/interview/stories';
import { CATALOG } from '../progress/made';
import { all, button, links, press, reads, sentences, speaks, type, words } from './page';

// The text checker looks its glossary up next to itself, and in a test with a page that place turns into http://localhost:3000/docs/terms.md.
vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
/** A stand-in for Claude that sends text in pieces and then waits, so a test decides when and how it ends. */
const claude = vi.hoisted(() => ({ asked: [] as string[], web: [] as (boolean | undefined)[], options: null as AskOptions | null, end: (_: { text: string } | { say: string; partial: string }) => {} }));
vi.mock('~/core/ai', async (real) => ({
  ...(await real<object>()), ai: { get: () => 'ready', on: () => () => {}, searches: true },
  askClaude: (input: string, o: AskOptions) => new Promise((ok, no) => { claude.asked.push(input); claude.web.push(o.web); claude.options = o; claude.end = (x) => ('say' in x ? no(x) : ok({ text: x.text, cut: false, sources: [] })); }),
}));
const out = vi.hoisted(() => ({ files: [] as [name: string, text: string][], copied: [] as string[] }));
vi.mock('~/core/platform', async (real) => ({ ...(await real<object>()), saveFile: async (name: string, text: string) => { out.files.push([name, text]); return 'saved'; }, copyText: async (s: string) => { out.copied.push(s); return true; } }));

const TODAY = '2026-12-30', NOW = new Date(2026, 11, 30, 10).getTime();
beforeEach(async () => {
  await store.startOver(); setClock(NOW); setCatalog(CATALOG); me.set({ name: 'Sam', start: 'some', also: [], minutes: 5, silent: false });
  claude.asked = []; claude.web = []; out.files = []; out.copied = [];
  window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  // The dialog element is there in this test page, and its two verbs are not.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => { cleanup(); setClock(null); });

const SCREENS = { firms: Firms, firm: FirmPage, prep: PrepPage, person: PersonPage, day: Day, bring: Bring } satisfies Record<string, FunctionComponent>;
const Page = ({ children }: { children: ComponentChildren }) => <>{children}<Dialogs /><Toasts /></>;
function open(name: keyof typeof SCREENS, arg?: string): void { cleanup(); go(name, arg, { replace: true }); const One = SCREENS[name]; render(<Page><One /></Page>); }
/** What the person wrote themselves, in their own way. */
const THEIRS = /pipeline deal|formatting|Beaumont|Marisol|Tomas/;
const check = (name: keyof typeof SCREENS, arg?: string, where = name as string) => { open(name, arg); reads(where, THEIRS); sentences(document.body, THEIRS, 8, 'header'); speaks(where); links(where); };
const cell = (label: RegExp) => all('input, textarea, select').find((x) => label.test(x.getAttribute('aria-label') ?? words(x.closest('label')) ?? '')), field = (label: RegExp) => { const l = all('label').find((x) => label.test(words(x))), own = l?.getAttribute('for'); return cell(label) ?? (own ? document.getElementById(own) : l?.querySelector<HTMLElement>('input, textarea, select')); };

/** Twenty-two firms at every stage, with people, talks, days, facts and steps, some full and some with almost nothing. */
function many(): void {
  for (let i = 0; i < 22; i++) {
    const id = addFirm({ name: ['Grackle & Pine', 'Thistle, Wren & Co.', 'Oxbow Lantern Partners of the Upper Gulf Coast and Permian Basin'][i] ?? `Quillback ${i} Partners`, stage: STAGES[i % STAGES.length].id, kind: i % 4 ? KINDS[i % KINDS.length].id : '' });
    if (i % 5 === 4) continue; // a name and a stage, and nothing else
    setFirm(id, { city: i % 2 ? 'Houston, TX' : '', group: i % 3 ? 'Energy' : '', role: 'Summer analyst', term: 'Summer 2028', url: i % 2 ? 'https://example.com/jobs' : '', next: i % 3 === 0 ? 'Write to someone there' : '', nextOn: i % 6 === 0 ? addDays(TODAY, i - 4) : '', why: i % 2 ? 'I grew up near Beaumont.' : '' });
    const p = savePerson(id, { name: 'Marisol Vance', role: ['Analyst', 'Managing Director', 'Chief of staff', ''][i % 4], who: '', alum: i % 2 === 0, met: i % 2 ? 'Career fair.' : '', ask: i % 3 ? '' : 'Did the pipeline deal close?' }), q = savePerson(id, { name: 'Tomas Reyburn', role: '', who: 'vp', alum: false, met: '', ask: '' });
    if (i % 2) saveTalk(id, { person: p, day: addDays(TODAY, -i), notes: 'Said the first week is all formatting.', asked: ['How does work get handed out here?'], thanked: i % 4 === 1 ? addDays(TODAY, -i) : '' });
    const f = firm(id)!;
    saveDate(f, { kind: (['interview', 'call', 'deadline', 'other'] as const)[i % 4], title: '', day: addDays(TODAY, (i % 9) + 1), time: i % 3 ? '10:00' : undefined }, { zone: i % 3 ? ['America/Chicago', 'America/New_York', ''][i % 3] : '', minutes: 45, link: i % 4 === 1 ? 'https://example.com/call' : '', place: i % 4 === 2 ? '12 Harbor St, Houston' : '', people: i % 2 ? [p] : [p, q] });
    saveDate(firm(id)!, { kind: 'interview', title: 'First round', day: addDays(TODAY, -3 - i), time: '09:00' }, { people: [p], minutes: 60, after: i % 2 ? 'They asked about working capital.' : '' });
    if (i % 3) saveFact(id, 'what', { text: 'Advises owners of oil and gas companies.', url: 'https://example.com/about', from: 'claude', checked: i % 2 === 0 });
    if (i % 4 === 0) saveFact(id, 'deal1', { text: 'Advised Pinyon Fork Energy on its sale.', url: '', from: 'claude', checked: false });
  }
}

describe('with nothing in it', () => {
  it('the list says what it is for and asks for one name', () => { check('firms'); expect(all('input')).toHaveLength(1); expect(words(document.body)).toContain('Start with one name.'); expect(button(/^Bring it in$/)).toBeTruthy(); });
  it('bringing in a list says what will happen before anything does', () => { check('bring'); expect(words(document.body)).toContain('before anything changes'); });
  it.each(['firm', 'prep', 'person', 'day'] as const)('an address that leads to no %s says so, and leads back', (name) => { open(name, 'gone-gone'); speaks(name); expect(words(document.body)).toMatch(/not on your list/); press(button(/Firms/)); expect(location.hash).toBe('#firms'); });
  it('a firm with only a name works on every screen', () => {
    const id = addFirm({ name: 'Grackle & Pine' }), p = savePerson(id, { name: 'Marisol Vance', role: '', who: '', alum: false, met: '', ask: '' });
    check('firms'); check('firm', id); check('prep', id); check('person', `${id}-${p}`);
    for (const kind of ['interview', 'call', 'other'] as const) for (const away of [0, 5, -5]) { const d = saveDate(firm(id)!, { kind, title: '', day: addDays(TODAY, away) }, {}); check('day', d, `day, ${kind}, ${away}`); }
    check('firm', id);
  });
});

describe('with twenty firms in it', () => {
  beforeEach(many);
  it('the list has each one once, in an order that makes sense', () => {
    check('firms');
    const rows = all('.firm-row').map((r) => words(r.querySelector('strong')));
    expect([...rows].sort()).toEqual(firms().map((f) => f.name).sort());
    expect(words(all('.board h2')[0])).toBe('Next up'); expect(words(all('.closed summary')[0])).toMatch(/^Closed, \d+ firms$/);
    // Only the thing for today is marked, and there is none today.
    expect(all('.board mark')).toHaveLength(0);
  });
  it('every firm, prep sheet, person and day reads well', () => {
    for (const f of firms()) {
      check('firm', f.id, `firm, ${f.name}`); check('prep', f.id, `prep, ${f.name}`);
      for (const p of f.people) check('person', `${f.id}-${p.id}`, `person at ${f.name}`);
      for (const d of datesOf(f)) check('day', d.id, `day at ${f.name}`);
    }
  });
  it('finds one by a few letters, and by who works there', () => {
    open('firms'); type(field(/Find or add/), 'oxb'); expect(all('.found .firm-row').map((r) => words(r.querySelector('strong')))).toEqual(['Oxbow Lantern Partners of the Upper Gulf Coast and Permian Basin']);
    type(field(/Find or add/), 'marisol'); expect(all('.found .firm-row').length).toBeGreaterThan(10);
    fireEvent.submit(document.querySelector('form')!); expect(firms().some((f) => /marisol/i.test(f.name)), 'enter adds what they typed only when no firm answers to it').toBe(true);
  });
});

describe('adding a firm', () => {
  const add = (name: string) => { type(field(/firm/i), name); fireEvent.submit(document.querySelector('form.find-add')!); };
  it('takes only a name, and puts in the capitals a phone leaves out', async () => {
    open('firms'); add('oxbow bank of the south'); expect(firms().map((f) => f.name)).toEqual(['Oxbow Bank of the South']);
    await waitFor(() => expect((field(/Find or add/) as HTMLInputElement).value).toBe('')); expect(words(document.querySelector('.toast'))).toContain('Oxbow Bank of the South is on your list.');
    add('  '); expect(firms()).toHaveLength(1);
  });
  it('opens a firm that is there already, however it is spelled', () => { const id = addFirm({ name: 'Quillback Partners, LLC' }); open('firms'); add('quillback partners'); expect(firms()).toHaveLength(1); expect(location.hash).toBe(`#firm-${id}`); });
});

describe('bringing in a list', () => {
  const file = 'id,date_found,firm,role,program_term,city,url,deadline,status,source\r\n1,2026-12-20,Grackle & Pine,Summer Analyst,Summer 2028,Houston,https://example.com/a,2027-01-15,target,Career fair\r\n2,2026-12-21,"Thistle, Wren & Co.",Summer Analyst,Summer 2028,"Dallas, TX",http://example.com/b,,contacted,A friend\r\n';
  it('shows what it understood, changes nothing until they say so, and nothing at all the second time', () => {
    open('bring'); type(field(/Paste your list/), file);
    reads('what it understood'); speaks('what it understood'); links('what it understood');
    expect(firms()).toHaveLength(0); expect(all('.bring-list strong').map(words)).toEqual(['Grackle & Pine', 'Thistle, Wren & Co.']); expect(words(document.body)).toContain('does not start with https://');
    press(button(/^Bring in 2 firms$/)); expect(firms().map((f) => [f.name, f.city, f.stage, f.url]).sort()).toEqual([['Grackle & Pine', 'Houston', 'looking', 'https://example.com/a'], ['Thistle, Wren & Co.', 'Dallas, TX', 'talking', '']]);
    const was = JSON.stringify(store.dump().docs, (k, v) => (k === 'at' ? undefined : v));
    open('bring'); type(field(/Paste your list/), file); reads('the same again'); speaks('the same again');
    expect((button(/^Bring in$/) as HTMLButtonElement).disabled).toBe(true); expect(JSON.stringify(store.dump().docs, (k, v) => (k === 'at' ? undefined : v))).toBe(was);
  });
  it('asks before it touches what they wrote', () => {
    open('bring'); type(field(/Paste your list/), file); press(button(/^Bring in 2 firms$/));
    setFirm(firms().find((f) => f.name === 'Grackle & Pine')!.id, { stage: 'interviewing' });
    open('bring'); type(field(/Paste your list/), file.replace(',target,', ',closed,')); expect(words(document.body)).toContain('You wrote something else'); reads('asking'); speaks('asking');
    press(button(/^Keep mine$/)); expect(firms().find((f) => f.name === 'Grackle & Pine')!.stage).toBe('interviewing');
  });
});

describe('looking a firm up', () => {
  const WHOLE = JSON.stringify({ firm: 'Quillback Partners, Houston', what: { text: 'Advises family-owned companies on sales.', url: 'https://quillback.example/about' }, deals: [{ text: 'Advised Alder Foods on its sale in May 2026.', url: 'https://quillback.example/alder' }, { text: 'Raised debt for a barge company in March 2026.', url: 'javascript:alert(1)' }], news: null }), HALF = WHOLE.slice(0, WHOLE.indexOf('Raised debt') + 5);
  it('keeps what arrived when it fails halfway, says so, and works when asked again', async () => {
    const id = addFirm({ name: 'Quillback Partners' }), p = savePerson(id, { name: 'Marisol Vance', role: 'Analyst', who: '', alum: true, met: 'My uncle knows her.', ask: 'Did the pipeline deal close?' });
    saveTalk(id, { person: p, day: TODAY, notes: 'She may leave in spring.', asked: [], thanked: '' }); setFirm(id, { why: 'I grew up near Beaumont.' }); saveDate(firm(id)!, { kind: 'interview', title: 'First round', day: addDays(TODAY, 1), time: '09:00' }, { people: [p] });
    open('prep', id); expect(words(document.querySelector('.told'))).toBe('Looking them up sends the name of the firm to a web search by Claude. Nothing about you or the people you know goes with it.');
    press(button(/^Look them up$/)); await waitFor(() => expect(words(document.querySelector('.look-now'))).toMatch(/^Looking up Quillback Partners/)); expect(document.querySelector('.told')).toBeNull(); speaks('looking');
    claude.options!.onText!(HALF); await waitFor(() => expect(words(document.querySelector('.look-now'))).toContain('So far: what they do and 1 deal.'));
    claude.end({ say: 'The connection dropped.', partial: HALF });
    await waitFor(() => expect(words(document.querySelector('.look-say'))).toBe('The connection dropped. What had already arrived is below.'));
    expect(all('.fact > p').map(words).filter((t) => /Advis/.test(t))).toEqual(['Advises family-owned companies on sales.', 'Advised Alder Foods on its sale in May 2026.']);
    expect(all('.fact input[type=checkbox]').every((x) => !(x as HTMLInputElement).checked)).toBe(true); expect(links('half')).toBe(2); reads('half', THEIRS); speaks('half');
    press(button(/^Look again$/)); await waitFor(() => expect(claude.asked).toHaveLength(2)); claude.end({ text: WHOLE });
    await waitFor(() => expect(all('.fact > p').map(words)).toContain('Raised debt for a barge company in March 2026.')); expect(links('whole')).toBe(2); expect(words(document.body)).toContain('No page came with this one. Find it yourself before you say it.');
    // Everything that went out held the name of the firm, and nothing about anyone.
    expect(claude.web).toEqual([true, true]);
    for (const q of claude.asked) { expect(q).toContain('Quillback Partners'); expect(q).not.toMatch(/Marisol|Vance|uncle|spring|pipeline|Beaumont|Sam\b|First round|2026-12|2027/); }
  });
  it('never puts back a box they have ticked or a line they wrote', async () => {
    const id = addFirm({ name: 'Quillback Partners' }); saveFact(id, 'what', { text: 'I read that they only do shipping.', url: '', from: 'you', checked: true });
    open('prep', id); press(button(/^Look them up$/)); claude.end({ text: WHOLE }); await waitFor(() => expect(firm(id)!.facts.deal2).toBeTruthy()); expect(firm(id)!.facts.what!.text).toBe('I read that they only do shipping.');
  });
});

describe('a call', () => {
  it('keeps the questions they ticked and the notes together, and gives a note to copy that is never sent', async () => {
    const id = addFirm({ name: 'Grackle & Pine' }), p = savePerson(id, { name: 'Marisol Vance', role: 'Analyst', who: '', alum: true, met: '', ask: '' });
    open('person', `${id}-${p}`);
    const asks = all('.ask-list input[type=checkbox]'); expect(asks).toHaveLength(5); expect(new Set(all('.ask-list label').map(words)).size).toBe(5);
    press(asks[1]); const notes = field(/^Notes/)!; type(notes, 'The first week is all formatting.'); fireEvent.focusOut(notes);
    await waitFor(() => expect(firm(id)!.talks).toMatchObject([{ person: p, day: TODAY, notes: 'The first week is all formatting.', thanked: '' }])); expect(firm(id)!.talks[0].asked).toHaveLength(1);
    press(button(/^Write it$/)); await waitFor(() => expect(document.querySelector('.note-paper')).toBeTruthy()); expect(words(document.body)).toContain('Still to fill in: [one thing they said]'); reads('the note', THEIRS); speaks('the note');
    type(field(/^What you said about/), 'checking the cash first.'); press(button(/^Copy the note$/)); await waitFor(() => expect(out.copied).toHaveLength(1));
    expect(out.copied[0]).toMatch(/^Hi Marisol,\n\n[^\n]*checking the cash first[^\n]*\n\n[^\n]+\n\nBest,\nSam$/); expect(out.copied[0]).not.toMatch(/\[|formatting/);
    await waitFor(() => expect(firm(id)!.talks).toMatchObject([{ thanked: TODAY, notes: 'The first week is all formatting.' }])); expect(words(document.body)).toContain('Bullpen does not send anything.'); expect(claude.asked).toEqual([]);
  });
});

describe('the day of an interview', () => {
  function plan() {
    const id = addFirm({ name: 'Grackle & Pine', city: 'Houston, TX' }), p = savePerson(id, { name: 'Marisol Vance', role: 'Analyst', who: '', alum: false, met: 'Career fair.', ask: 'Did the pipeline deal close?' });
    saveTalk(id, { person: p, day: addDays(TODAY, -4), notes: 'She may leave in spring.', asked: [], thanked: '' });
    return { id, p, d: saveDate(firm(id)!, { kind: 'interview', title: 'First round', day: TODAY, time: '10:00' }, { zone: 'America/Chicago', minutes: 45, link: 'https://example.com/call', people: [p] }) };
  }
  it('opens by itself that morning, and turns into a place to write once it is over', async () => {
    const { id, d } = plan(); open('firms'); // 10:00 in this test is 04:00 in Chicago when the clock here is UTC, and never after it
    expect(words(document.querySelector('h1'))).toBe('First round at Grackle & Pine'); expect(words(document.body)).toContain('Nothing new to learn today.'); reads('the morning', THEIRS); speaks('the morning'); expect(links('the morning')).toBe(1);
    expect(all('.asks li')).toHaveLength(5);
    press(button(/^All firms$/)); expect(location.hash).toBe('#firms-all');
    setClock(NOW + 14 * 3_600_000 - 60_000 * 1); cleanup(); if (today() === TODAY) {
      open('firms'); await waitFor(() => expect(words(document.body)).toContain('How did it go?')); reads('afterwards', THEIRS); speaks('afterwards');
      const box = field(/How it went/)!; type(box, 'They asked about working capital.'); fireEvent.focusOut(box); await waitFor(() => expect(firm(id)!.more.get(d)!.after).toBe('They asked about working capital.'));
      expect(words(document.querySelector('h1')), 'the page they are writing on stays').toBe('First round at Grackle & Pine');
      open('firms'); expect(words(document.querySelector('h1'))).toBe('Firms');
    }
  });
  it('goes into a calendar as one moment, with nothing private in it', async () => {
    const { d } = plan(); open('day', d); press(button(/^Put it in my calendar$/)); await waitFor(() => expect(out.files).toHaveLength(1));
    const [name, text] = out.files[0]; expect(name).toBe('Grackle-Pine-interview.ics');
    expect(text).toContain('DTSTART:20261230T160000Z\r\n'); expect(text).toContain('DTEND:20261230T164500Z\r\n'); expect(text).toContain('SUMMARY:First round with Grackle & Pine\r\n'); expect(text).toContain('URL:https://example.com/call\r\n');
    expect(text).not.toMatch(/spring|pipeline|Career fair|Sam/);
  });
  it('only ever offers to practice what they can already do', () => {
    const { d } = plan(); open('day', d); expect(button(/^Start$/), 'nothing answered yet, so nothing to warm up with').toBeUndefined(); expect(running.get()).toBeNull();
  });
});

describe('the way to what they wrote under Interviews', () => {
  it('leads to the very page, and every address on these screens is one the app has', async () => {
    const id = addFirm({ name: 'Grackle & Pine' }), d = saveDate(firm(id)!, { kind: 'interview', title: '', day: TODAY }, {});
    open('prep', id); press(button(/^Write one$/)); expect(location.hash).toBe('#stories');
    stories.put('s1', { ...EMPTY, title: 'The ferry', what: 'The engine failed.', at: 5 }); open('prep', id); press(button(/^Practice them$/)); expect(location.hash).toBe('#stories-practice');
    pitch.set({ story: ['I grew up by the water.', '', '', ''] }); open('day', d); expect(words(document.querySelector('.day-opening'))).toBe('I grew up by the water.'); press(button(/^Change it$/)); expect(location.hash).toBe('#stories-pitch-story');
    expect(Object.keys({ ...firmScreens, ...interviewScreens })).toEqual(expect.arrayContaining(['stories', 'firms', 'firm', 'prep', 'person', 'day', 'bring']));
  });
});

describe('what comes from outside', () => {
  it('is never drawn as anything but words, and only leads to https', () => {
    const id = addFirm({ name: '<b>Quillback</b>', url: 'javascript:alert(1)' }), p = savePerson(id, { name: '<img src=x onerror=alert(1)>', role: '', who: '', alum: false, met: '', ask: '' });
    for (const [slot, url] of [['what', 'javascript:alert(1)'], ['deal1', 'http://example.com'], ['deal2', 'https://user:pass@example.com'], ['news', 'https://example.com/ok']] as const) saveFact(id, slot, { text: '<script>alert(1)</script> Some words about them.', url, from: 'claude', checked: false });
    writeCells(id, { 'in:#1': { firm: 'x', url: 'data:text/html,x', role: '<i>Analyst</i>' } }); const d = saveDate(firm(id)!, { kind: 'interview', title: '<u>x</u>', day: TODAY }, { link: 'javascript:alert(1)', people: [p] });
    for (const [name, arg] of [['firms', 'all'], ['firm', id], ['prep', id], ['person', `${id}-${p}`], ['day', d]] as const) { open(name, arg); expect(all('img, script, b > b, i > i, u')).toHaveLength(0); expect([name, links(name)]).toEqual([name, name === 'prep' ? 1 : name === 'firms' ? LISTS.length : 0]); }
  });
});
