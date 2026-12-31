// @vitest-environment happy-dom
/** The same story written on two devices, and stories from the version that kept each of them as one thing. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '~/core/app';
import { go } from '~/core/router';
import { stories as readElsewhere } from '~/firms/stories';
import { allStories, EMPTY, stories, type Story } from '~/interview/stories';
import { Stories } from '~/interview/StoriesScreen';
import { kit as makeKit, memoryDisk, Store, type Cells } from '~/core/store';
import { arrives, sent, twoDevices, type Other } from './other';

const all = (q: string) => [...document.querySelectorAll<HTMLElement>(q)];
let other: Other;
const theirs = () => other.kit.folder<Story>('story'), before = () => other.kit.shelf<Story>('stories');
const old: Story = { ...EMPTY, title: 'The food bank', what: 'Nobody was in charge.', did: 'I called everyone.', themes: ['leadership'], at: 5 };
beforeEach(async () => { window.scrollTo = () => {}; await store.startOver(); other = await twoDevices(); });
afterEach(() => { cleanup(); });

describe('one story on two devices', () => {
  it('keeps the words from the phone and the title from the laptop', async () => {
    stories.put('a', { ...EMPTY, title: 'Food', at: 5 }); await sent();
    expect(theirs().one('a')?.title).toBe('Food');
    other.there.online = false;
    theirs().patch('a', { did: 'I called everyone that evening.' }); theirs().patch('a', { result: 'All 40 boxes went out.' });
    stories.patch('a', { title: 'The food bank' }); await sent();
    other.there.online = true; other.there.wake(); await arrives(other); await arrives(other); await sent();
    for (const s of [stories.one('a'), theirs().one('a')]) expect(s).toMatchObject({ title: 'The food bank', did: 'I called everyone that evening.', result: 'All 40 boxes went out.' });
  });
  it('writes only the part that was changed, from the page as well', async () => {
    stories.put('a', { ...EMPTY, title: 'Food', at: 5 }); await sent(); go('stories', 'a'); render(<Stories />);
    await waitFor(() => expect(all('textarea').length).toBe(5));
    const was = store.cells('story-a');
    fireEvent.input(all('textarea')[2], { target: { value: 'I made a list.' } });
    const now = store.cells('story-a');
    expect(Object.keys(now).filter((k) => now[k] !== was[k])).toEqual(['did']);
    theirs().patch('a', { title: 'The food bank' }); await arrives(other);
    await waitFor(() => expect((all('input')[0] as HTMLInputElement).value).toBe('The food bank')); expect((all('textarea')[2] as HTMLTextAreaElement).value).toBe('I made a list.');
  });
  it('is gone everywhere once it was deleted, and comes back whole', async () => {
    stories.put('a', { ...old }); await sent(); expect(theirs().all()).toHaveLength(1);
    const undo = stories.remove('a'); await sent();
    expect(stories.all()).toEqual([]); expect(theirs().all()).toEqual([]); expect(JSON.stringify(other.account.docs.get('data/users/u1/story-a'))).not.toMatch(/food/);
    undo(); await sent(); expect(theirs().one('a')).toMatchObject(old);
  });
});

describe('stories from the version before', () => {
  it('open as they were, also on the pages for a firm', async () => {
    before().put('a', old); before().put('b', { title: 'Half' } as Story); await arrives(other);
    expect(allStories().map((s) => s.id).sort()).toEqual(['a', 'b']); expect(stories.one('a')).toEqual(old); expect(readElsewhere().map((s) => s.title).sort()).toEqual(['Half', 'The food bank']);
  });
  it('take a change to one part and keep the others', async () => {
    before().put('a', old); await arrives(other);
    stories.patch('a', { result: 'All of them went out.' }); stories.patch('a', { what: '' });
    expect(stories.one('a')).toEqual({ ...old, result: 'All of them went out.', what: '' }); await sent();
    const page = makeKit(await (async () => { const s = new Store(memoryDisk()); await s.open(); await s.join(other.account.device(), 'u1'); await new Promise((ok) => setTimeout(ok, 10)); return s; })());
    expect(page.folder<Story>('story').one('a')).toEqual({ ...old, result: 'All of them went out.', what: '' });
  });
  it('that were written later, by a page that was still open in the old version, win over what is older', async () => {
    stories.put('a', { ...old }); await sent(); await new Promise((ok) => setTimeout(ok, 5));
    before().put('a', { ...old, title: 'From the old page' }); await arrives(other);
    expect(stories.one('a')!.title).toBe('From the old page');
    stories.patch('a', { title: 'Mine again' }); expect(stories.one('a')).toEqual({ ...old, title: 'Mine again' });
  });
  it('can be deleted here or on a page in the old version, and nothing of them stays in the account', async () => {
    before().put('a', old); before().put('b', { ...old, title: 'The other one' }); await arrives(other); await sent(); expect(stories.all()).toHaveLength(2);
    stories.remove('a'); await sent(); before().remove('b'); await arrives(other); await sent();
    expect(stories.all()).toEqual([]); expect(JSON.stringify([...other.account.docs].filter(([p]) => /stor/.test(p)))).not.toMatch(/food|other one/);
  });
  it('can be changed and deleted although the clock of their computer was days ahead', async () => {
    const late = Date.now() + 5 * 86_400_000, cells: Cells = { a: [late, { ...old } as never] };
    await other.account.device().doc('data/users/u1/stories').set({ v: 1, c: cells as never }); await arrives(other);
    expect(stories.one('a')?.title).toBe('The food bank');
    stories.patch('a', { title: 'New' }); expect(stories.one('a')?.title).toBe('New');
    const undo = stories.remove('a'); expect(stories.all()).toEqual([]); undo(); expect(stories.one('a')).toEqual({ ...old, title: 'New' });
  });
  it('come back from a copy that was saved then', async () => {
    const file = { app: 'bullpen', v: 2, at: '2026-12-20T18:00:00.000Z', docs: { stories: { a: [5, old] } } };
    await store.restore(file); expect(stories.one('a')).toEqual(old); expect(store.cells('stories')).toEqual({});
    stories.patch('a', { title: 'Changed' }); await store.restore(file); expect(stories.one('a')!.title).toBe('Changed');
    const back = await store.restore(file, 'back'); expect(back.changed).toBe(1); expect(stories.one('a')!.title).toBe('The food bank');
    await back.undo(); expect(stories.one('a')!.title).toBe('Changed');
    stories.remove('a'); await store.restore(file); expect(stories.one('a')).toEqual(old);
  });
});
