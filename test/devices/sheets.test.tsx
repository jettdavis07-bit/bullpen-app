// @vitest-environment happy-dom
/** A model that was started again with other numbers never gets the sheet from before. Each device here is a fresh copy of the whole app with a disk of its own. */
import { cleanup, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ModelTask } from '~/core/model';
import { memoryDisk, type Disk } from '~/core/store';
import { Account, type Device } from '../helpers/account';
import { pause } from './other';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function app(disk: Disk, device: Device | null) {
  vi.resetModules();
  const { store } = await import('~/core/app'), state = await import('~/models/state'), { showCell } = await import('~/models/work'), { models } = await import('~/content/models/acct/one-year'), { render } = await import('@testing-library/preact'), { useDesk } = await import('~/models/Desk'), { Toasts } = await import('~/ui/dialogs');
  store.useDisk(disk); if (device) store.expect(); await store.open(); await store.join(device, device && 'u1'); await pause(20);
  const lab: ModelTask = models[0], first = (w: Awaited<ReturnType<typeof state.openWork>>) => w.run.steps!.flatMap((s) => s.cells)[0];
  return {
    edit(w: Awaited<ReturnType<typeof state.openWork>>) { showCell(w.book, w.key, first(w)); },
    store, lab, state, open: () => state.openWork(lab),
    /** Fills in the first cell, the way the page saves it. */
    async fill() { const w = await state.openWork(lab); showCell(w.book, w.key, first(w)); await state.keepBook(lab.id, w.book); state.keep(lab.id, { ...w.kept, begun: true }); await store.flush(); await pause(20); return w; },
    async look() { const w = await state.openWork(lab); return { seed: w.kept.seed, filled: w.book.value(first(w)) !== null, right: w.book.value(first(w)) === w.key.value(first(w)) }; },
    /** The desk of the page, without the grid. */
    sit(w: Awaited<ReturnType<typeof state.openWork>>, opened: (w: unknown) => void) { function Probe() { useDesk(w, opened); return null; } return render(<><Probe /><Toasts /></>); },
    settled: async () => { await store.flush(); await pause(20); },
  };
}
const both = async () => { const account = new Account(), a = account.device(), b = account.device(), disks = [memoryDisk(), memoryDisk()]; const laptop = await app(disks[0], a), w = await laptop.fill(), phone = await app(disks[1], b); return { account, a, b, disks, laptop, phone, seed: w.kept.seed }; };

it('queues both the sheet and its model record before a reload in the same turn', async () => {
  const disk = memoryDisk(), p = await app(disk, null), w = await p.open();
  p.sit(w, () => {});
  await pause(10);
  const sheet = vi.spyOn(disk, 'bigPut'), record = vi.spyOn(disk, 'save');
  p.edit(w);
  expect(sheet).toHaveBeenCalled();
  expect(record.mock.calls.some(([, name]) => name === 'models')).toBe(true);
  cleanup();
  const again = await app(disk, null);
  expect(await again.look()).toEqual({ seed: w.kept.seed, filled: true, right: true });
});

describe('a model that was started again on the phone', () => {
  it('opens empty on a laptop that still has the sheet from before', async () => {
    const t = await both(); expect(await t.phone.look()).toMatchObject({ filled: true, right: true });
    const again = t.phone.state.startAgain(t.phone.lab); await t.phone.settled(); await t.laptop.settled();
    expect(await t.laptop.look()).toEqual({ seed: again.kept.seed, filled: false, right: false });
  });
  it('opens on the laptop with what was filled in since', async () => {
    const t = await both(); t.phone.state.startAgain(t.phone.lab); await t.phone.fill(); await t.laptop.settled();
    expect(await t.laptop.look()).toMatchObject({ filled: true, right: true });
  });
  it('does not show the old sheet on a laptop that heard of it and then lost its connection', async () => {
    const t = await both(); t.phone.state.startAgain(t.phone.lab); await t.phone.settled(); await t.laptop.settled();
    t.a.online = false;
    await expect(t.laptop.open()).rejects.toThrow(/account cannot be reached/);
  });
  it('does not get the old sheet back from a laptop that had not sent it yet', async () => {
    const t = await both(); t.a.online = false;
    await Promise.race([t.laptop.fill(), pause(50)]); await pause(5); // a real change, but from before the numbers changed
    const again = t.phone.state.startAgain(t.phone.lab); await t.phone.settled();
    t.a.online = true; t.a.wake(); t.laptop.store.wake(); await pause(60); await t.laptop.settled();
    for (const d of [t.phone, t.laptop]) expect(await d.look()).toEqual({ seed: again.kept.seed, filled: false, right: false });
  });
  it('goes back to the old numbers together with its sheet when somebody went on with them on the laptop later', async () => {
    const t = await both(); t.a.online = false;
    t.phone.state.startAgain(t.phone.lab); await t.phone.settled(); await pause(5);
    await Promise.race([t.laptop.fill(), pause(50)]);
    t.a.online = true; t.a.wake(); t.laptop.store.wake(); await pause(60); await t.laptop.settled(); await t.phone.settled();
    for (const d of [t.phone, t.laptop]) expect(await d.look()).toEqual({ seed: t.seed, filled: true, right: true });
  });
  it('keeps what the phone fills in although the laptop that started it again has a clock that is days ahead', async () => {
    const t = await both(), real = Date.now; vi.spyOn(Date, 'now').mockImplementation(() => real() + 5 * 86_400_000);
    const again = t.laptop.state.startAgain(t.laptop.lab); vi.restoreAllMocks(); await t.laptop.settled();
    await t.phone.fill(); await t.phone.settled(); await t.laptop.settled();
    for (const d of [t.phone, t.laptop]) expect(await d.look()).toEqual({ seed: again.kept.seed, filled: true, right: true });
  });
  it('opens empty on the laptop although its old sheet was saved while its clock was days ahead', async () => {
    const t = await both(), real = Date.now; vi.spyOn(Date, 'now').mockImplementation(() => real() + 5 * 86_400_000);
    await t.laptop.fill(); vi.restoreAllMocks(); await t.phone.settled(); await t.phone.open();
    const again = t.phone.state.startAgain(t.phone.lab); await t.phone.settled(); await t.laptop.settled();
    for (const d of [t.phone, t.laptop]) expect(await d.look()).toEqual({ seed: again.kept.seed, filled: false, right: false });
  });
  it('is not undone by a laptop that only had it open', async () => {
    const t = await both(), w = await t.laptop.open(), opened = vi.fn(); t.laptop.sit(w, opened); await pause(10);
    t.a.online = false; const again = t.phone.state.startAgain(t.phone.lab); await t.phone.settled();
    document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('pagehide')); await pause(300);
    t.a.online = true; t.a.wake(); await pause(60); await t.laptop.settled();
    await waitFor(() => expect(opened).toHaveBeenCalledOnce()); expect(document.querySelector('.toast')?.textContent).toMatch(/another device/);
    expect(await t.phone.look()).toEqual({ seed: again.kept.seed, filled: false, right: false });
  });
});

describe('on one device', () => {
  it('a model that was started again without an account stays empty after a reload, and keeps what is filled in then', async () => {
    const disk = memoryDisk(); let p = await app(disk, null); await p.fill(); p.state.startAgain(p.lab); await p.settled();
    p = await app(disk, null); expect(await p.look()).toMatchObject({ filled: false }); await p.fill();
    p = await app(disk, null); expect(await p.look()).toMatchObject({ filled: true, right: true });
  });
  it('a model that has been improved since does not get its old sheet once it was begun again', async () => {
    const disk = memoryDisk(); let p = await app(disk, null); const w = await p.fill();
    p.state.kept.put(p.lab.id, { ...w.kept, begun: true, print: 'from before' }); await pause(5);
    const now = await p.open(); expect(now.renewed).toBe(true); p.state.keep(p.lab.id, { ...now.kept, begun: true }); await p.settled(); // pressed the first button, and left
    p = await app(disk, null); expect(await p.look()).toMatchObject({ filled: false });
  });
  it('a model that was started again does not get its old sheet from a copy, when only what is missing is added', async () => {
    const p = await app(memoryDisk(), null), w = await p.fill(), { file } = await p.store.copy();
    const again = p.state.startAgain(p.lab); await p.settled(); await p.store.restore(JSON.parse(JSON.stringify(file)), 'add');
    expect(await p.look()).toEqual({ seed: again.kept.seed, filled: false, right: false });
    await p.store.restore(JSON.parse(JSON.stringify(file)), 'back'); expect(await p.look()).toEqual({ seed: w.kept.seed, filled: true, right: true });
  });
  it('a model comes back with its sheet from a copy after everything was erased', async () => {
    const p = await app(memoryDisk(), null), w = await p.fill(), { file } = await p.store.copy();
    await p.store.startOver(); await p.store.restore(JSON.parse(JSON.stringify(file)), 'add'); expect(await p.look()).toEqual({ seed: w.kept.seed, filled: true, right: true });
  });
  it('a sheet from the version before, which did not write down when it was begun, still opens', async () => {
    const disk = memoryDisk(); let p = await app(disk, null); const w = await p.fill();
    const { from: _, ...old } = { from: 0, ...w.kept }; p.state.kept.put(p.lab.id, old); await p.settled();
    p = await app(disk, null); expect(await p.look()).toMatchObject({ filled: true, right: true });
  });
});
