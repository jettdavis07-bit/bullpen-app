/** Two or more whole apps side by side on one pretend account: each has its own store, router, dialogs and screens, and is drawn in a box of its own. */
import { act, fireEvent, render } from '@testing-library/preact';
import { h, type ComponentType } from 'preact';
import { expect, vi } from 'vitest';
import { memoryDisk, type Disk } from '~/core/store';
import type { Device } from '../helpers/account';

export const pause = (ms = 0): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
export const words = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

export function ready(): void {
  window.scrollTo = () => {}; window.scrollBy = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
}

/** Starts the app with a memory of its own. `device` is its connection to the account, or null for the public page. */
export async function app(device: Device | null, place: Disk | 'browser' = memoryDisk(), uid = 'u1', want: string[] = []) {
  vi.resetModules();
  const core = await import('~/core/app'), router = await import('~/core/router'), time = await import('~/core/time'), data = await import('~/firms/data'), dialogs = await import('~/ui/dialogs');
  const screens: Record<string, ComponentType> = {
    person: (await import('~/firms/Person')).PersonPage, firm: (await import('~/firms/Firm')).FirmPage, day: (await import('~/firms/Day')).Day,
    stories: (await import('~/interview/StoriesScreen')).Stories, preferences: (await import('~/settings/Preferences')).Preferences, firms: (await import('~/firms/Firms')).Firms,
  };
  /** Pages that bring a lot with them, for the tests that want them. */
  const more: Record<string, () => Promise<ComponentType>> = {
    model: async () => (await import('~/models/ModelPage')).ModelPage, interview: async () => (await import('~/interview/RoomScreen')).Room, interviews: async () => (await import('~/interview/Interviews')).Interviews,
    debrief: async () => (await import('~/interview/Debrief')).Debrief, today: async () => (await import('~/today/Today')).Today,
  };
  for (const k of want) screens[k] = await more[k]();
  const written = await import('~/interview/stories'), { store } = core;
  const disk = place === 'browser' ? await (await import('~/core/store')).deviceDisk() : place;
  store.useDisk(disk);
  if (device) store.expect();
  await store.open();
  await store.join(device, device && uid);
  await pause(10);
  let box: HTMLElement | null = null, drawn: ReturnType<typeof render> | null = null;
  const all = (q: string): HTMLElement[] => [...(box?.querySelectorAll<HTMLElement>(q) ?? [])];
  const self = {
    store, core, router, time, data, dialogs, stories: written.stories, pitch: written.pitch, device, disk, all,
    get box() { return box!; },
    /** Goes to a page, the way a link does. */
    async open(screen: string, arg?: string) {
      self.leave();
      await act(() => { router.go(screen, arg, { replace: true }); });
      box = document.createElement('div'); document.body.append(box);
      const One = screens[screen];
      drawn = render(h('div', null, h(One, null), h(dialogs.Dialogs, null), h(dialogs.Toasts, null)), { container: box, baseElement: box });
      await pause(5);
      return self;
    },
    leave() { drawn?.unmount(); drawn = null; box?.remove(); box = null; },
    button: (name: RegExp) => all('button').find((b) => name.test(b.getAttribute('aria-label') ?? words(b))),
    press(el: Element | null | undefined) { expect(el, 'something to press').toBeTruthy(); fireEvent.click(el!); },
    field(label: RegExp) {
      const at = all('input, textarea, select').find((x) => label.test(x.getAttribute('aria-label') ?? ''));
      if (at) return at as HTMLInputElement;
      const l = all('label').find((x) => label.test(words(x))), id = l?.getAttribute('for');
      return (id ? box!.querySelector(`[id="${id}"]`) : l?.querySelector('input, textarea, select')) as HTMLInputElement | null;
    },
    /** Types a whole text, and leaves the box when `out`. */
    async type(label: RegExp, value: string, out = true) {
      const el = self.field(label);
      expect(el, `a box called ${label}`).toBeTruthy();
      fireEvent.input(el!, { target: { value } });
      if (out) fireEvent.focusOut(el!);
      await pause(5);
    },
    said: () => words(box?.querySelector('.toast span')),
    /** Everything there is to read on the page. */
    page: () => words(box),
    /** Loses the connection, or gets it back. */
    cut() { device!.online = false; },
    async back() { device!.online = true; device!.wake(); store.wake(); await pause(20); await self.sync(); },
    async sync() { await store.flush(); await pause(20); },
  };
  return self;
}
export type App = Awaited<ReturnType<typeof app>>;
/** Everybody has heard of everything. */
export async function together(...apps: Pick<App, 'sync'>[]): Promise<void> { for (let i = 0; i < 3; i++) for (const a of apps) await a.sync(); }
/** Makes the next time stamps later than the ones so far. */
export const later = (): Promise<void> => pause(4);
