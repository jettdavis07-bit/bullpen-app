// @vitest-environment happy-dom
/** What somebody sees of the saving: a copy that is loaded, a browser that keeps nothing, an account that is slow, and dates typed by hand. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dates, me, nextDate, setCatalog, store } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import { memoryDisk, Store, type Copy } from '~/core/store';
import { setClock, today } from '~/core/time';
import { rows } from '~/generated/catalog';
import { addFirm, datesOf, firm } from '~/firms/data';
import { editDate } from '~/firms/forms';
import { setRun } from '~/practice/run';
import { aboutCopy } from '~/settings/copy';
import { Preferences } from '~/settings/Preferences';
import { Today } from '~/today/Today';
import { Welcome } from '~/today/Welcome';
import { DateInput, readTyped } from '~/ui/controls';
import { Dialogs, Toasts } from '~/ui/dialogs';
import { Shell } from '~/ui/Shell';
import { all, button, press, speaks, words } from '../firms/page';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });

const DAY1 = new Date(2026, 11, 31, 10).getTime(), catalog = readCatalog(rows);
const copyOf = (name: string, answers: number, more: Copy['docs'] = {}): Copy => ({ app: 'bullpen', v: 2, at: '2026-12-20T18:00:00.000Z', docs: { me: { name: [5, name], since: [5, 5] }, 'log-2026-12-19': Object.fromEntries(Array.from({ length: answers }, (_, i) => [`${(1000 + i).toString(36)}.a`, [5, ['d:x', 0, 1, 1, 1, 5, 'd']] as const])), ...more } });
const load = (file: unknown) => { const box = document.querySelector<HTMLInputElement>('input[type=file]')!; Object.defineProperty(box, 'files', { configurable: true, value: [{ text: async () => (typeof file === 'string' ? file : JSON.stringify(file)) }] }); fireEvent.change(box); };
const said = () => words(document.querySelector('.toast span'));

beforeEach(async () => {
  await store.startOver(); setClock(DAY1); setCatalog(catalog); setRun(null); me.set({ name: 'Alex', since: 1 });
  window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => { cleanup(); setClock(null); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('loading a copy', () => {
  const open = () => render(<><Preferences /><Dialogs /><Toasts /></>);
  it('knows whose it is, from which day, and how many answers are in it', () => {
    expect(aboutCopy(copyOf('Robin', 480))).toEqual({ name: 'Robin', day: '2026-12-20', answers: 480 });
    expect(aboutCopy({ app: 'bullpen', docs: {} })).toEqual({ name: '', day: null, answers: 0 });
    for (const x of [null, 7, {}, { app: 'other', docs: {} }, { app: 'bullpen' }]) expect(() => aboutCopy(x)).toThrow();
  });
  it('asks first, and warns when it is somebody else’s', async () => {
    open(); load(copyOf('Robin', 3));
    await waitFor(() => expect(document.querySelector('dialog')).not.toBeNull());
    const t = words(document.querySelector('dialog'));
    expect(t).toMatch(/December 20/); expect(t).toMatch(/3 answers/); expect(t).toMatch(/Robin/); expect(t).toMatch(/Alex/);
    speaks('the question about a copy');
    expect(store.names('log-').length).toBe(0);
    press(button(/^Cancel$/));
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
    expect(me.get().name).toBe('Alex'); expect(store.names('log-').length).toBe(0);
  });
  it('adds what is missing, says how much, and takes it back', async () => {
    open(); load(copyOf('Alex', 2, { firms: { x: [5, 1] } }));
    await waitFor(() => button(/^Add what is missing/));
    expect(words(document.querySelector('dialog'))).not.toMatch(/mixed/);
    press(button(/^Add what is missing/));
    await waitFor(() => expect(said()).toBe('3 things came back.'));
    expect(store.cells('firms').x[1]).toBe(1);
    press(button(/^Undo$/));
    await waitFor(() => expect(store.cells('firms').x[1]).toBeNull());
  });
  it('says so when nothing was missing, and when the file is something else', async () => {
    open(); load(copyOf('Alex', 0));
    await waitFor(() => button(/^Add what is missing/));
    press(button(/^Add what is missing/));
    await waitFor(() => expect(said()).toBe('Nothing in this copy was missing.'));
    load('not a file of ours');
    await waitFor(() => expect(said()).toBe('That file is not a Bullpen copy.'));
  });
  it('puts everything back as it was when that is what they want', async () => {
    store.write('notes', { a: 'before' });
    const file = JSON.parse(JSON.stringify(store.dump()));
    store.write('notes', { a: 'oops' });
    open(); load(file);
    await waitFor(() => button(/^Put everything back/));
    press(button(/^Put everything back/));
    await waitFor(() => expect(said()).toBe('1 thing came back.'));
    expect(store.cells('notes').a[1]).toBe('before');
  });
});

describe('saving a copy', () => {
  it('says so when the account did not answer and something may be missing', async () => {
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
    const file = { ...store.dump(), big: {} }, copy = vi.spyOn(Store.prototype, 'copy').mockResolvedValue({ file, whole: true });
    render(<><Preferences /><Toasts /></>);
    press(button(/^Save a copy$/)); await waitFor(() => expect(said()).toBe('Saved to your downloads.'));
    copy.mockResolvedValue({ file, whole: false });
    press(button(/^Save a copy$/)); await waitFor(() => expect(said()).toMatch(/Your account did not answer, so models and interviews from other devices may be missing\./));
  });
});

describe('where the work is kept', () => {
  const says = () => { const s = all('.prefs section').find((x) => /Your data/.test(words(x)))!; return words(s.querySelector('p')); };
  it('is said as it is', () => {
    const state = vi.spyOn(Store.prototype, 'state', 'get'), keeps = vi.spyOn(Store.prototype, 'keeps', 'get');
    keeps.mockReturnValue(false); state.mockReturnValue('nowhere');
    render(<Preferences />); expect(says()).toMatch(/does not let Bullpen keep anything/); expect(says()).toMatch(/Save a copy before you leave/); cleanup();
    state.mockReturnValue('saved'); render(<Preferences />); expect(says()).toMatch(/only in your Claude account/); cleanup();
    keeps.mockReturnValue(true); state.mockReturnValue('stuck'); render(<Preferences />); expect(says()).toMatch(/not taken the last changes yet/); cleanup();
    state.mockReturnValue('saved'); render(<Preferences />); expect(says()).toMatch(/on this device and in your Claude account/);
  });
});

describe('an account that is slow', () => {
  const SHEETS = [{ id: 'today', name: 'Today', icon: 'calendar' as const }], shell = () => render(<Shell sheets={SHEETS} screens={{ today: { load: async () => () => <h1>Today</h1> } }} welcome={Welcome} />);
  it('is waited for before anybody is taken for a stranger, and only so long', async () => {
    me.set({ since: 0 });
    vi.useFakeTimers();
    const looks = vi.spyOn(Store.prototype, 'isLooking', 'get').mockReturnValue(true);
    shell();
    expect(document.querySelector('input')).toBeNull();
    await vi.advanceTimersByTimeAsync(3000);
    expect(words(document.querySelector('h1'))).toBe('Looking for your work'); expect(all('button').length).toBe(0);
    await vi.advanceTimersByTimeAsync(8000);
    speaks('looking');
    press(button(/^Start new$/));
    await vi.advanceTimersByTimeAsync(10);
    expect(words(document.querySelector('h1'))).toMatch(/^Get ready for banking interviews/);
    const guess = vi.spyOn(me, 'guess');
    fireEvent.submit(document.querySelector('form')!); await vi.advanceTimersByTimeAsync(10); fireEvent.submit(document.querySelector('form')!); await vi.advanceTimersByTimeAsync(10);
    press(button(/^New to this/));
    expect(guess).toHaveBeenCalledTimes(1);
    cleanup(); looks.mockReturnValue(false); me.set({ since: 0 });
    shell();
    expect(words(document.querySelector('h1'))).toMatch(/^Get ready for banking interviews/);
  });
});

describe('a day typed by hand', () => {
  it('takes 27 for 2027, and waits while a year is half typed', () => {
    const t = '2026-12-31';
    expect(readTyped('0027-02-10', false, t)).toBe('2027-02-10');
    expect(readTyped('2027-02-10', false, t)).toBe('2027-02-10');
    for (const half of ['0002-02-10', '0020-02-10', '0202-02-10', '0095-02-10', '12027-02-10', '2027-02-30', '1026-01-01', '9999-12-31']) expect(readTyped(half, false, t), half).toBeNull();
    expect(readTyped('', true, t)).toBeNull();
    expect(readTyped('', false, t)).toBe('');
  });
  it('shows the whole year once they leave the box, and says when it cannot be read', async () => {
    const got: unknown[] = [];
    render(<DateInput label="Day" value="" onChange={(d) => got.push(d)} />);
    const box = document.querySelector('input')!;
    fireEvent.input(box, { target: { value: '0027-02-10' } });
    expect(got).toEqual(['2027-02-10']);
    box.focus(); box.blur();
    await waitFor(() => expect(box.value).toBe('2027-02-10'));
    fireEvent.input(box, { target: { value: '0202-02-10' } });
    expect(got[1]).toBeNull();
    box.focus(); box.blur();
    await waitFor(() => expect(words(document.querySelector('[role=alert]'))).toBe('Check the year.'));
    expect(box.value).toBe('0202-02-10');
  });
  it('is kept in the form for a firm, which stays open when the day is not one', async () => {
    const id = addFirm({ name: 'Quillback' });
    render(<><Dialogs /><Toasts /></>); editDate(firm(id)!);
    await waitFor(() => expect(document.querySelector('dialog input[type=date]')).not.toBeNull());
    const box = document.querySelector<HTMLInputElement>('dialog input[type=date]')!, save = () => fireEvent.submit(document.querySelector('dialog form')!);
    fireEvent.input(box, { target: { value: '0202-02-10' } }); save();
    await waitFor(() => expect(words(document.querySelector('dialog'))).toMatch(/Check the year\./));
    fireEvent.input(box, { target: { value: '0027-02-10' } }); save();
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
    expect(datesOf(firm(id)!).map((d) => d.day)).toEqual(['2027-02-10']); expect(said()).toBe('Saved. The first screen shows it too.');
    editDate(firm(id)!);
    await waitFor(() => expect(document.querySelector('dialog input[type=date]')).not.toBeNull());
    fireEvent.input(document.querySelector('dialog input[type=date]')!, { target: { value: '2026-02-10' } }); save();
    await waitFor(() => expect(said()).toBe('Saved. That day has passed, so it is under Earlier.'));
  });
  it('is not dropped in silence by the welcome', async () => {
    me.set({ since: 0 });
    render(<Welcome />); fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(document.querySelector('input[type=date]')).not.toBeNull());
    const box = document.querySelector<HTMLInputElement>('input[type=date]')!, next = () => fireEvent.submit(document.querySelector('form')!);
    fireEvent.input(box, { target: { value: '0202-02-10' } }); next();
    await waitFor(() => expect(words(document.querySelector('[role=alert]'))).toBe('Check the year.'));
    fireEvent.input(box, { target: { value: '2026-02-10' } }); next();
    await waitFor(() => expect(words(document.querySelector('[role=alert]'))).toBe('That day has passed.'));
    fireEvent.input(box, { target: { value: '0027-02-10' } }); next();
    await waitFor(() => button(/^New to this/)); press(button(/^New to this/));
    expect(dates.all().map((d) => d.day)).toEqual(['2027-02-10']);
  });
});

describe('the day itself', () => {
  it('an interview that is over makes room for the next one', () => {
    dates.put('a', { kind: 'interview', title: 'First round', day: '2026-12-31', time: '09:00', zone: 'America/New_York', minutes: 60 });
    dates.put('b', { kind: 'interview', title: 'Superday', day: '2027-01-08', time: '09:00' });
    const at = (iso: string) => { setClock(Date.parse(iso)); return nextDate()?.id; };
    expect(at('2026-12-31T14:30:00Z')).toBe('a');
    expect(at('2026-12-31T15:01:00Z')).toBe('b');
    dates.put('a', { kind: 'interview', title: 'First round', day: '2026-12-31', time: '09:00' }); // from before the zone was kept with it: it may be on a clock further west
    const nine = new Date(2026, 11, 31, 9).getTime();
    setClock(nine + 3 * 3_600_000); expect(nextDate()?.id).toBe('a');
    setClock(nine + 5 * 3_600_000); expect(nextDate()?.id).toBe('b');
    dates.put('a', { kind: 'deadline', title: 'Apply', day: '2026-12-31' });
    setClock(new Date(2026, 11, 31, 23).getTime()); expect(nextDate()?.id).toBe('a');
  });
  it('turns on a first page that was left open', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    dates.put('b', { kind: 'interview', title: 'Superday', day: '2027-01-02' });
    render(<Today />);
    expect(words(document.querySelector('.hero-day'))).toBe('Thursday. Superday is in 2 days.');
    setClock(DAY1 + 86_400_000); expect(today()).toBe('2027-01-01');
    await vi.advanceTimersByTimeAsync(61_000);
    expect(words(document.querySelector('.hero-day'))).toBe('Friday. Superday is tomorrow.');
    setClock(DAY1 + 2 * 86_400_000); fireEvent(document, new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(10);
    expect(words(document.querySelector('.hero-day'))).toBe('Saturday. Superday is today.');
  });
});

it('a disk that keeps nothing is the memory', () => { expect(memoryDisk(false).keeps).toBe(false); });
