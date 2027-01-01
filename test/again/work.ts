/** Real work on the real pages: a model half built, an interview held, a copy saved and loaded. */
import { act, cleanup, fireEvent, waitFor } from '@testing-library/preact';
import { expect, vi } from 'vitest';
import { memoryDisk, type Disk } from '~/core/store';
import type { Device } from '../helpers/account';
import { app, pause, ready, words } from './apps';

export const PAGES = ['model', 'interview', 'interviews', 'debrief'];
export const MINE = 'I grew up on the coast and kept the books for a bait shop, and that is where I first saw a balance sheet.';
let files: { name: string; text: string }[] = [], blobs: Blob[] = [];
/** Before each test: catches what the page saves as a file. */
export function begin(): void {
  ready(); files = []; blobs = [];
  URL.createObjectURL = (b: Blob) => { blobs.push(b); return 'blob:x'; }; URL.revokeObjectURL = () => {};
  const was = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((t: string, o?: ElementCreationOptions) => { const el = was(t, o); if (t === 'a') (el as HTMLAnchorElement).click = () => { void blobs.at(-1)!.text().then((text) => files.push({ name: (el as HTMLAnchorElement).download, text })); }; return el; }) as typeof document.createElement);
}
export function end(): void { cleanup(); document.body.innerHTML = ''; vi.restoreAllMocks(); }

export const wait = (f: () => unknown) => waitFor(() => { const x = f(); expect(x).toBeTruthy(); return x; }, { timeout: 20_000 });
export async function device(d: Device | null, uid: string, disk: Disk = memoryDisk()) {
  const a = await app(d, disk, uid, PAGES), { readCatalog } = await import('~/core/catalog'), { rows } = await import('~/generated/catalog'), state = await import('~/models/state'), { modelFor } = await import('~/practice/library'), { a1 } = await import('~/sheet/engine'), tape = await import('~/interview/tape');
  a.core.setCatalog(readCatalog(rows)); if (!a.core.me.get().since) a.core.me.set({ name: uid === 'u1' ? 'Alex' : 'Robin', since: 1 });
  const task = (await modelFor('acct.days'))!;
  return { ...a, state, task, a1, tape };
}
export type Dev = Awaited<ReturnType<typeof device>>;
/** Goes to a cell, types into the line above the grid and puts it down, as somebody does. */
export async function put(a: Dev, at: string, text: string) {
  const name = a.all('.sh-name')[0] as HTMLInputElement;
  await act(() => { fireEvent.input(name, { target: { value: at } }); }); await act(() => { fireEvent.keyDown(name, { key: 'Enter' }); });
  await act(() => { fireEvent.input(a.all('.sh-fx textarea')[0], { target: { value: text } }); });
  await act(() => { a.press(a.button(/^Put it down$/)); }); await pause(2);
}
/** Step 1 is done and checked, and one cell of step 2 has a formula in their own way of writing it. */
export async function build(a: Dev) {
  await a.open('model', 'acct-days'); await wait(() => a.button(/^Start with the first step$/)); a.press(a.button(/^Start with the first step$/)); await pause(20);
  const w = await a.state.openWork(a.task), [one, two] = w.run.steps!;
  for (const c of one.cells) await put(a, a.a1(c), w.key.formula(c)!.text);
  a.press(a.button(/^Check this step/)); await wait(() => a.button(/^Next step/)); a.press(a.button(/^Next step/)); await pause(20);
  await put(a, a.a1(two.cells[0]), `${w.key.formula(two.cells[0])!.text}*(1+0)`);
  await pause(320); a.leave(); await a.sync();
  return { one: one.cells, two: two.cells };
}
/** Sits down with Theo, answers one question and ends it. */
export async function interview(a: Dev): Promise<string> {
  await a.open('interviews'); a.press(a.button(/^Start the interview$/)); await wait(() => a.tape.live.get().tape); await a.open('interview'); await wait(() => a.all('textarea')[0]);
  fireEvent.input(a.all('textarea')[0], { target: { value: MINE } }); await pause(10); a.press(a.button(/^That is my answer/));
  await wait(() => (a.tape.live.get().tape?.turns.length ?? 0) > 1); await pause(20);
  a.press(a.button(/^Leave the interview$/)); await pause(10); await a.open('interviews'); await wait(() => a.button(/^End it and see the report$/)); a.press(a.button(/^End it and see the report$/));
  await wait(() => a.tape.past.all().length); await a.sync();
  return a.tape.past.all()[0].id;
}
export async function save(a: Dev): Promise<{ name: string; text: string; said: string }> { const n = files.length; await a.open('preferences'); a.press(a.button(/^Save a copy$/)); await wait(() => files.length > n); await wait(() => a.said()); return { ...files.at(-1)!, said: a.said() }; }
export async function load(a: Dev, text: string, how: RegExp): Promise<{ asked: string; said: string }> {
  await a.open('preferences'); const box = a.all('input[type=file]')[0]; Object.defineProperty(box, 'files', { configurable: true, value: [{ text: async () => text }] }); fireEvent.change(box);
  await wait(() => a.all('dialog')[0]); const asked = words(a.all('dialog')[0]); a.press(a.button(how)); await wait(() => a.said()); return { asked, said: a.said() };
}
/** What the model page says, and what is in the cells behind it. */
export async function model(a: Dev, cells: { one: { row: number; col: number; sheet: string }[]; two: { row: number; col: number; sheet: string }[] }) {
  await a.open('model', 'acct-days'); await wait(() => a.all('.model')[0]); await pause(20);
  const w = await a.state.openWork(a.task), t = words(a.all('.model-side')[0]);
  const out = { step: /Step \d of \d/.exec(t)?.[0] ?? t.slice(0, 60), one: cells.one.filter((c) => w.book.value(c) !== null).length, typed: w.book.typed(cells.two[0]), bar: '' };
  const name = a.all('.sh-name')[0]; fireEvent.input(name, { target: { value: a.a1(cells.two[0]) } }); await act(() => { fireEvent.keyDown(name, { key: 'Enter' }); }); await pause(5); out.bar = (a.all('.sh-fx textarea')[0] as HTMLTextAreaElement).value;
  return out;
}
export const report = async (a: Dev, id: string) => { await a.open('debrief', id); await wait(() => a.all('h1')[0] && !a.all('.waiting')[0]); await pause(10); return a.page(); };

