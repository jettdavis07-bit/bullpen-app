// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { me, store } from '~/core/app';
import * as platform from '~/core/platform';
import { Preferences } from '~/settings/Preferences';
import { Dialogs, Toasts } from '~/ui/dialogs';

beforeEach(async () => {
  await store.open();
  await store.startOver();
  render(<><Preferences /><Dialogs /><Toasts /></>);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const click = (text: string) => fireEvent.click(screen.getByRole('button', { name: text }));
const load = (data: string) => fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [{ text: async () => data }] } });

it('saves the workbook and interview as well as the small records', async () => {
  const save = vi.spyOn(platform, 'saveFile').mockResolvedValue('saved');
  await store.bigPut('books/model', { sheets: [1] });
  await store.bigPut('tapes/story', { text: 'reply' });
  me.set({ name: 'Local' });
  click('Save a copy');
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  const file = JSON.parse(String(save.mock.calls[0][1]));
  expect(file.big['books/model'].value.sheets).toEqual([1]);
  expect(file.big['tapes/story'].value.text).toBe('reply');
  expect(file.docs.me.name[1]).toBe('Local');
});
it('labels an incomplete download even after the warning has gone', async () => {
  const save = vi.spyOn(platform, 'saveFile').mockResolvedValue('saved');
  vi.spyOn(store, 'copy').mockResolvedValue({ file: { ...store.dump(), big: {} }, whole: false });
  click('Save a copy');
  await waitFor(() => expect(save.mock.calls[0][0]).toMatch(/-partial.json$/));
});
it('keeps both choices explicit and restores the current value on Undo', async () => {
  me.set({ name: 'Now' });
  const data = JSON.stringify({ app: 'bullpen', docs: { me: { name: [1000,'Before'], school: [1000,'School'] } } });
  load(data);
  fireEvent.click(await screen.findByText('Add what is missing'));
  await waitFor(() => expect(me.get().school).toBe('School'));
  expect(me.get().name).toBe('Now');
  load(data);
  fireEvent.click(await screen.findByText('Put everything back as it was then'));
  await waitFor(() => expect(me.get().name).toBe('Before'));
  click('Undo');
  await waitFor(() => expect(me.get().name).toBe('Now'));
});
it('leaves data alone if the student cancels a reset', async () => {
  me.set({ name: 'Keep' });
  click('Start over');
  await screen.findByText('Erase everything');
  click('Cancel');
  expect(me.get().name).toBe('Keep');
  await waitFor(() => expect(screen.queryByText('Erase everything')).toBeNull());
});
it('clears the workbook and profile together after explicit confirmation', async () => {
  me.set({ name: 'Erase' });
  await store.bigPut('books/model', { sheets: [1] });
  click('Start over');
  await screen.findByText('Erase everything');
  click('Erase everything');
  await waitFor(() => expect(me.get().name).toBe(''));
  expect(await store.bigGet('books/model')).toBeNull();
});