// @vitest-environment happy-dom
/** Bullpen on a web page of its own: what somebody sees who was sent one page of it, and how they tell us that an answer is wrong. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { me, setCatalog, store } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import type { Exercise } from '~/core/exercise';
import { codeHome } from '~/core/platform';
import { go, router } from '~/core/router';
import { rows } from '~/generated/catalog';
import { screens as learn } from '~/learn/screens';
import { FlagIt, flags, reportUrl } from '~/practice/flags';
import { fetchTask } from '~/practice/library';
import { setRun } from '~/practice/run';
import { screens as puzzle } from '~/puzzle/screens';
import { Preferences } from '~/settings/Preferences';
import { Welcome } from '~/today/Welcome';
import { Dialogs } from '~/ui/dialogs';
import { useLoad } from '~/ui/hooks';
import { Shell, type Screen } from '~/ui/Shell';
import { screens as wordList } from '~/words/screens';
import { all, button, links, named, press, reads, sentences, speaks, type, words } from '../firms/page';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });

const HOME = 'https://github.com/example/bullpen', G = globalThis as { claude?: unknown }, catalog = readCatalog(rows);
/** What the build writes into the head of a page of its own. */
const online = (home = HOME): void => { const m = document.createElement('meta'); m.name = 'code'; m.content = home; document.head.append(m); };
const SCREENS: Record<string, Screen> = { today: { load: async () => () => <h1>Today</h1> }, practice: { load: async () => () => <h1>Practice</h1> }, ...learn, ...wordList, ...puzzle };
const SHEETS = [{ id: 'today', name: 'Today', icon: 'calendar' as const }, { id: 'practice', name: 'Practice', icon: 'pencil' as const }];
const shell = () => render(<Shell sheets={SHEETS} screens={SCREENS} welcome={Welcome} />);
const settled = () => waitFor(() => { expect(all('h1').length).toBe(1); expect(document.querySelector('.waiting')).toBeNull(); });

beforeEach(async () => {
  await store.startOver(); setCatalog(catalog); setRun(null); window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => { cleanup(); delete G.claude; document.querySelector('meta[name="code"]')?.remove(); vi.restoreAllMocks(); });

describe('somebody who was sent one page', () => {
  const PAGES: [string, string | undefined, RegExp][] = [['lesson', 'acct-link', /Depreciation goes up/], ['words', 'ebitda', /^EBITDA$/], ['puzzle', undefined, /./]];
  it('reads that page first, and is told what it is a part of', async () => {
    for (const [name, arg, title] of PAGES) {
      expect(SCREENS[name].guest, name).toBe(true);
      go(name, arg, { replace: true }); shell(); await settled();
      await waitFor(() => expect(words(document.querySelector('.words-card h2') ?? document.querySelector('h1'))).toMatch(title)); // on a wide screen the word stands beside the list
      expect(words(document.querySelector('.guest-bar p'))).toBe('This is a page from Bullpen, which gets you ready for banking interviews, five minutes at a time.');
      expect(document.querySelector('.dock')).toBeNull(); expect(document.documentElement.classList.contains('guest')).toBe(true); expect(document.documentElement.classList.contains('no-dock')).toBe(false);
      speaks(name); cleanup();
    }
  });
  it('is asked the three questions once they press Start, or go anywhere else', async () => {
    go('lesson', 'acct-link', { replace: true }); shell(); await settled();
    press(button(/^Start$/));
    await waitFor(() => expect(words(document.querySelector('h1'))).toBe('Get ready for banking interviews, five minutes at a time.'));
    expect(router.get().screen).toBe('today'); expect(document.querySelector('.guest-bar')).toBeNull(); expect(document.documentElement.classList.contains('guest')).toBe(false); expect(document.documentElement.classList.contains('no-dock')).toBe(true);
    cleanup(); go('practice', undefined, { replace: true }); shell();
    expect(words(document.querySelector('h1'))).toBe('Get ready for banking interviews, five minutes at a time.');
  });
  it('finds the tabs and no bar once they have answered them', async () => {
    me.set({ since: Date.now() });
    go('lesson', 'acct-link', { replace: true }); shell(); await settled();
    expect(document.querySelector('.guest-bar')).toBeNull(); expect(document.documentElement.classList.contains('guest')).toBe(false);
    go('practice'); await waitFor(() => expect(words(document.querySelector('h1'))).toBe('Practice'));
    expect(all('.tab').map(words)).toEqual(['Today', 'Practice']);
  });
});

describe('where the code is', () => {
  it('is known only when the page says so in its head, and only on GitHub', () => {
    expect(codeHome()).toBeNull();
    for (const [said, known] of [[HOME, HOME], ['https://github.com/a.b/c_d-e', 'https://github.com/a.b/c_d-e'], ['https://github.com/example', null], ['https://example.com/a/b', null], ['javascript:alert(1)', null], ['https://github.com/a/b/issues?x=1', null], ['', null]] as const) {
      online(said); expect(codeHome(), said).toBe(known); document.querySelector('meta[name="code"]')!.remove();
    }
    online(); G.claude = { use: async () => null }; expect(codeHome(), 'inside Claude').toBeNull();
  });
  it('is on the first page and in Preferences, and is not mentioned where there is none', () => {
    render(<Welcome />); expect(links('the first page')).toBe(0); expect(words(document.body)).not.toMatch(/no account/); cleanup();
    render(<Preferences />); expect(links('preferences')).toBe(0); expect(words(document.body)).not.toMatch(/About Bullpen/); cleanup();
    online();
    render(<Welcome />); expect(all('a').map((a) => a.getAttribute('href'))).toEqual([HOME]); expect(links('the first page')).toBe(1); reads('the first page'); sentences(document.body); speaks('the first page'); cleanup();
    render(<Preferences />); expect(all('a').map((a) => a.getAttribute('href'))).toEqual([HOME, `${HOME}/issues/new/choose`]); links('preferences'); reads('preferences'); sentences(document.body, /$^/, 8); speaks('preferences'); cleanup();
    flags.put('q:acct.da-01', { item: 'q:acct.da-01', id: 'q:acct.da-01', title: 'What is depreciation?', note: '', at: Date.now() });
    render(<Preferences />); expect(all('a').filter((a) => words(a) === 'Tell us on GitHub')).toHaveLength(1);
  });
});

const FORM = readFileSync('.github/ISSUE_TEMPLATE/1-wrong-answer.yml', 'utf8'), FIELDS = [...FORM.matchAll(/^ {4}id: (\S+)$/gm)].map((m) => m[1]);
const task = async (item: string, seed = 7, quick = false): Promise<Exercise> => (await fetchTask({ item, seed, quick }))!;
describe('telling us that an answer is wrong', () => {
  it('fills in the form with the question, our answer and what they wrote', async () => {
    const ex = await task('d:acct.wc/days:2'), u = new URL(reportUrl(HOME, ex, 'It should be 44 days, because…\nI used 365.'));
    expect(FIELDS).toEqual(['question', 'says', 'right', 'where']);
    expect(u.origin + u.pathname).toBe(`${HOME}/issues/new`);
    expect([...u.searchParams.keys()]).toEqual(['template', 'title', ...FIELDS]);
    expect(u.searchParams.get('template')).toBe('1-wrong-answer.yml'); expect(u.searchParams.get('title')).toBe(`${/^title: "(.*)"$/m.exec(FORM)![1]}${ex.title}`);
    expect(u.searchParams.get('right')).toBe('It should be 44 days, because…\nI used 365.'); expect(u.searchParams.get('where')).toBe(ex.id); expect(ex.id).toMatch(/^d:acct\.wc\/days:2@\w+$/);
    expect(u.searchParams.get('question')!.split('\n').length).toBeGreaterThan(1); expect(u.searchParams.get('says')).toMatch(/^Answer: .+\nWorking: /);
  });
  it('fits into an address for every question and drill there is, and holds no markup', async () => {
    const long: string[] = [], marks: string[] = [], seen = new Set<string>();
    for (const c of catalog) {
      const id = c.item.replace(/:\d$/, ''); if (seen.has(id)) continue; seen.add(id);
      const u = reportUrl(HOME, await task(c.item, 3, c.type === 'question'), 'x'.repeat(600)), q = new URL(u).searchParams;
      if (u.length > 8000) long.push(`${c.item} ${u.length}`);
      if (/\[\[|\*\*|undefined|NaN|\[object/.test(`${q.get('question')}${q.get('title')}`)) marks.push(`${c.item} ${q.get('question')!.slice(0, 80)}`);
    }
    expect(seen.size).toBeGreaterThan(1000); expect(long).toEqual([]); expect(marks).toEqual([]);
  }, 60_000);
  it('cuts a long note between two letters, also when the letters are faces', async () => {
    const ex = await task('q:acct.da-01'), note = `${'🙂'.repeat(300)}`, right = new URL(reportUrl(HOME, ex, note)).searchParams.get('right')!;
    expect(right).toMatch(/^(🙂)+ …$/u); expect(right.length).toBeGreaterThan(100);
    expect(new URL(reportUrl(HOME, ex, 'Short.')).searchParams.get('right')).toBe('Short.');
  });
  it('keeps it on their own list as well, and offers the form only where there is one', async () => {
    const ex = await task('q:acct.da-01', 1, true);
    render(<><FlagIt ex={ex} /><Dialogs /></>);
    press(button(/^Something looks wrong$/)); await waitFor(() => expect(all('dialog textarea')).toHaveLength(1));
    expect(all('dialog a')).toHaveLength(0); expect(all('dialog button').map(named)).toContain('Put it on the list'); expect(words(document.querySelector('dialog'))).toMatch(/only you can see/);
    press(button(/^Cancel$/)); await waitFor(() => expect(all('dialog')).toHaveLength(0)); cleanup(); online();
    render(<><FlagIt ex={ex} /><Dialogs /></>);
    press(button(/^Something looks wrong$/)); await waitFor(() => expect(all('dialog a')).toHaveLength(1));
    sentences(document.querySelector('dialog')!); links('the form');
    type(document.querySelector('dialog textarea'), 'The tax rate is wrong.');
    await waitFor(() => expect(new URL(document.querySelector('dialog a')!.getAttribute('href')!).searchParams.get('right')).toBe('The tax rate is wrong.'));
    const a = document.querySelector('dialog a')!; a.addEventListener('click', (e) => e.preventDefault()); fireEvent.click(a);
    await waitFor(() => expect(flags.get().get(ex.id)?.note).toBe('The tax rate is wrong.'));
  });
});

describe('a file that did not arrive', () => {
  it('is fetched by loading the page again on a page of its own, and by asking again inside Claude', async () => {
    const reload = vi.spyOn(location, 'reload').mockImplementation(() => {});
    let tries = 0;
    const load = async () => { tries++; if (tries === 1) throw new Error('gone'); return 'here'; };
    const One = () => { const { value, error, again } = useLoad(load, []); return <p>{error ? <button type="button" onClick={again}>Try again</button> : value}</p>; };
    render(<One />); await waitFor(() => expect(button(/Try again/)).toBeTruthy());
    press(button(/Try again/)); expect(reload).toHaveBeenCalledTimes(1); expect(tries).toBe(1);
    G.claude = { use: async () => null };
    press(button(/Try again/)); await waitFor(() => expect(screen.getByText('here')).toBeTruthy()); expect(reload).toHaveBeenCalledTimes(1); expect(tries).toBe(2);
  });
});
