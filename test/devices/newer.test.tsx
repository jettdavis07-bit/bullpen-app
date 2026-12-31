// @vitest-environment happy-dom
/** Something is open here and goes on somewhere else: the page shows the newer one, says so, and never writes the old one over it. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { me, setCatalog, store } from '~/core/app';
import type { ModelTask } from '~/core/model';
import { go, router } from '~/core/router';
import { models as oneYear } from '~/content/models/acct/one-year';
import { DealPage } from '~/deals/DealPage';
import { keep as keepDeal, keptOf, type Kept } from '~/deals/shelf';
import type { Move } from '~/deals/types';
import { Room } from '~/interview/RoomScreen';
import { file, keptOf as lineFor, live, newTape, past, planFor } from '~/interview/tape';
import type { Tape } from '~/interview/types';
import { useDesk, type Desk } from '~/models/Desk';
import { ModelPage } from '~/models/ModelPage';
import { kept, openWork, slugOf, startAgain, type Work } from '~/models/state';
import { showCell } from '~/models/work';
import { Book, type BookData } from '~/sheet/engine';
import { Dialogs, toast, Toasts } from '~/ui/dialogs';
import { SOLD, engine } from '../deals/standin';
import { all, button, press, words } from '../firms/page';
import { bank } from '../interview/bank';
import { CATALOG } from '../progress/made';
import { arrives, pause, sent, sight, twoDevices, type Other } from './other';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
vi.mock('~/deals/open', async () => await import('../deals/standin'));
vi.mock('~/interview/start', async (real) => ({ ...(await real<object>()), loadBank: async () => bank }));

const SAID = 'You went on with this on another device.', said = () => words(document.querySelector('.toast span')), still = window.matchMedia;
let other: Other;
beforeEach(async () => {
  await store.startOver(); setCatalog(CATALOG); me.set({ name: 'Sam', since: 1 });
  window.scrollTo = () => {}; window.scrollBy = () => {}; Element.prototype.scrollIntoView = () => {};
  window.matchMedia = ((q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} })) as never;
  other = await twoDevices();
});
afterEach(async () => { cleanup(); sight('visible'); toast('', undefined, 0); await pause(5); window.matchMedia = still; });

describe('a deal', () => {
  const concrete = engine.mandates[0], at = (moves: readonly Move[], more: Partial<Kept> = {}): Kept => ({ moves: [...moves], read: moves.length, seed: concrete.seed, at: 1, ms: 0, stage: 'call', day: 1, ...more });
  const title = () => words(document.querySelector('h1')), next = (n: number) => engine.play(concrete, SOLD.slice(0, n)).scene!.title;
  const open = async () => { go('deal', 'concrete'); render(<><DealPage /><Dialogs /><Toasts /></>); await waitFor(() => expect(document.querySelector('h1')).toBeTruthy()); await pause(40); };
  const further = async (n: number) => { other.kit.shelf<Kept>('deals').put('concrete', at(SOLD.slice(0, n), { at: 2 })); await arrives(other); };

  it('goes on from where the other device is, and says so', async () => {
    keepDeal('concrete', at(SOLD.slice(0, 2))); await sent(); await open();
    expect(title()).toBe(next(2));
    await further(5);
    await waitFor(() => expect(title()).toBe(next(5)));
    expect(said()).toBe(SAID); expect(keptOf('concrete')!.moves).toEqual(SOLD.slice(0, 5));
  });
  it('does not take a press that was on its way when the newer one came', async () => {
    await open();
    press(document.getElementById('deal-go')); // the move itself waits a moment, so that the button can say it is busy
    other.kit.shelf<Kept>('deals').put('concrete', at(SOLD.slice(0, 5), { at: 2 })); await other.store.flush();
    await pause(150);
    expect(keptOf('concrete')!.moves).toEqual(SOLD.slice(0, 5)); expect(title()).toBe(next(5));
  });
  it('says nothing about what was done here', async () => {
    await open();
    press(document.getElementById('deal-go')); await waitFor(() => expect(keptOf('concrete')!.moves).toHaveLength(1)); await sent(); await pause(40);
    expect(document.querySelector('.toast')).toBeNull(); expect(title()).toBe(next(1));
  });
  it('waits with the message until somebody looks', async () => {
    keepDeal('concrete', at(SOLD.slice(0, 2))); await sent(); await open();
    sight('hidden'); await further(5);
    expect(document.querySelector('.toast')).toBeNull();
    sight('visible');
    await waitFor(() => expect(said()).toBe(SAID)); expect(title()).toBe(next(5));
  });
});

describe('a spreadsheet model', () => {
  const lab: ModelTask = oneYear[0], slug = slugOf(lab.id), cells = (w: Work) => w.run.steps!.flatMap((s) => s.cells);
  /** Fills in so many cells on the other device, the way its page would. */
  const there = async (w: Work, n: number, step: number) => {
    const book = new Book(w.run.start); cells(w).slice(0, n).forEach((c) => showCell(book, w.key, c));
    await other.kit.drawer<BookData>('books').put(slug, book.toData());
    other.kit.shelf<object>('models').put(lab.id, { ...w.kept, begun: true, step, at: Date.now() });
  };
  /** The page without the grid: what the sheet and the clock hang on. */
  let desk: Desk, renewed: number;
  function Probe({ work }: { work: Work }) { desk = useDesk(work, () => {}, () => { renewed++; }); return <p>{desk.turn}</p>; }
  const begin = async () => { const w = await openWork(lab); kept.put(lab.id, { ...w.kept, begun: true }); await sent(); return openWork(lab); };

  it('is opened again, and what was here is not saved over it', async () => {
    const w = await begin(); renewed = 0; render(<Probe work={w} />); await pause(10);
    showCell(w.book, w.key, cells(w)[0]);
    await there(w, 5, 1); await arrives(other);
    expect(renewed).toBe(1);
    showCell(w.book, w.key, cells(w)[1]); desk.set({ step: 0 }); cleanup(); await sent();
    const now = await openWork(lab);
    expect(now.kept.step).toBe(1); expect(cells(w).slice(0, 5).map((c) => now.book.value(c))).toEqual(cells(w).slice(0, 5).map((c) => w.key.value(c)));
  });
  it('shows the newer sheet on the page, and says so', async () => {
    const w = await begin(); go('model', slug); render(<><ModelPage /><Dialogs /><Toasts /></>);
    await waitFor(() => expect(words(document.body)).toMatch(/Step 1 of/));
    await there(w, 6, 1); await arrives(other);
    await waitFor(() => expect(words(document.body)).toMatch(/Step 2 of/)); expect(said()).toBe(SAID);
  });
  it('waits for a sheet that is still on its way, and says when it did not come', async () => {
    const w = await begin(), late = Date.now() + 60_000;
    kept.put(lab.id, { ...w.kept, sheet: late });
    const opened = openWork(lab, 20);
    await pause(30); const book = new Book(w.run.start); showCell(book, w.key, cells(w)[0]);
    await other.store.bigPut(`books/${slug}`, book.toData() as never, late);
    const now = await opened;
    expect(now.behind).toBe(false); expect(now.book.value(cells(w)[0])).toEqual(w.key.value(cells(w)[0]));
    kept.put(lab.id, { ...now.kept, sheet: late + 60_000 });
    expect((await openWork(lab, 5)).behind).toBe(true);
  });
  it('that was started again elsewhere does not get its old sheet back', async () => {
    const w = await begin(); showCell(w.book, w.key, cells(w)[0]); await store.bigPut(`books/${slug}`, w.book.toData() as never); await sent();
    startAgain(lab); await sent();
    await store.bigPut(`books/${slug}`, w.book.toData() as never, 5); // a device that never heard of it still has the old one
    const now = await openWork(lab, 5);
    expect(now.kept.seed).not.toBe(w.kept.seed); expect(now.book.value(cells(w)[0])).toBeNull();
  });
});

describe('a practice interview', () => {
  const start = (o: Partial<Tape> = {}): Tape => ({ ...newTape(planFor({ who: 'theo', kind: 'first', minutes: 10, seed: 3 }), 'talk', false), ...o });
  const answers = (t: Tape, n: number, words = 'An answer given on the phone, with a number in it.'): Tape => ({ ...t, clock: 60 * n, turns: Array.from({ length: n + 1 }, (_, i) => ({ item: { ...t.turns[0].item, ask: `Question number ${i + 1}, please?` }, score: null, seconds: 60, lines: [{ by: 'them' as const, as: 'ask' as const, text: `Question number ${i + 1}, please?` }, ...(i < n ? [{ by: 'you' as const, as: 'answer' as const, text: words, ms: 20_000 }] : [])] })) });
  const sit = async (): Promise<Tape> => {
    live.set({ tape: start(), draft: '' }); go('interview', undefined, { replace: true }); render(<><Room /><Toasts /></>);
    await waitFor(() => expect(all('textarea')).toHaveLength(1)); await pause(20); await sent();
    return live.get().tape!;
  };
  const there = () => other.kit.record<{ tape: Tape | null; draft: string }>('interview', { tape: null, draft: '' });

  it('goes on from the further one, and waits before the clock runs again', async () => {
    const t = await sit(); there().set({ tape: answers(t, 2) }); await arrives(other);
    await waitFor(() => expect(said()).toBe(SAID));
    expect(words(document.body)).toMatch(/Theo is waiting for you/); expect(live.get().tape!.turns).toHaveLength(3);
    press(button(/^Carry on$/)); await waitFor(() => expect(words(document.body)).toMatch(/Question number 3, please/));
  });
  it('that is over goes to its report, and the old one is not filed over it', async () => {
    const t = await sit(), done: Tape = { ...answers(t, 3), ended: 'finished' };
    await other.kit.drawer<Tape>('tapes').put(t.id, done); other.kit.shelf<object>('interviews').put(t.id, lineFor(done)); there().set({ tape: null, draft: '' });
    await arrives(other);
    await waitFor(() => expect(router.get()).toEqual({ screen: 'debrief', arg: t.id })); expect(said()).toBe(SAID);
    cleanup(); await sent();
    expect(live.get().tape).toBeNull(); expect(past.one(t.id)!.asked).toBe(4);
  });
  it('is not written over by a page that is out of sight, whatever becomes of it', async () => {
    const t = await sit(); sight('hidden'); there().set({ tape: answers(t, 2) }); await arrives(other);
    sight('hidden'); cleanup(); await sent();
    expect(live.get().tape!.turns).toHaveLength(3); expect(there().get().tape!.turns).toHaveLength(3);
  });
  it('is not taken back by a page that only let the clock run', async () => {
    const t = await sit(), box = document.querySelector('textarea')!;
    fireEvent.input(box, { target: { value: 'I grew up on the coast and kept the books for a shop.' } }); await pause(10); press(button(/^That is my answer/));
    await waitFor(() => expect(live.get().tape!.turns.flatMap((x) => x.lines).some((l) => l.by === 'you')).toBe(true));
    await pause(30); const mine = live.get().tape!; await sent();
    there().set({ tape: { ...t, clock: 15 } }); await arrives(other); await sent();
    expect(live.get().tape!.turns.length).toBe(mine.turns.length); expect(document.querySelector('.toast')).toBeNull();
    expect(there().get().tape!.turns.length).toBe(mine.turns.length);
  });
  it('left alone goes on as before when nothing happened elsewhere', async () => {
    const t = await sit(); await file({ ...answers(t, 1), id: 'another' }); await pause(20);
    expect(router.get().screen).toBe('interview'); expect(document.querySelector('.toast')).toBeNull();
  });
});
