/** @jsxImportSource preact */
/** Shared by my checks of phone-1 to phone-9: a made-up phone, and sessions opened the way the app opens them. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { me, setCatalog, store } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import { rows } from '~/generated/catalog';
import { Session } from '~/practice/Session';
import { begin, pick, setRun, type Line } from '~/practice/run';
import { Keypad } from '~/ui/Keypad';

export const catalog = readCatalog(rows);
export const pause = (ms = 0): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
export const words = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
export const all = <E extends Element = HTMLElement>(q: string, from: ParentNode = document.body): E[] => [...from.querySelectorAll<E>(q)];
export const named = (el: Element): string => el.getAttribute('aria-label') || words(el);
export const button = (name: RegExp | string, from: ParentNode = document.body): HTMLButtonElement | undefined => all<HTMLButtonElement>('button', from).find((b) => (typeof name === 'string' ? named(b) === name : name.test(named(b))));

/** What the window is: width, height, and whether there is a finger or a mouse. */
export function screen(o: { width: number; height: number; touch?: boolean }): void {
  const touch = o.touch ?? true;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: o.width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: o.height });
  const one = (q: string): boolean => {
    const m = /^\(([a-z-]+):\s*([^)]+)\)$/.exec(q.trim());
    if (!m) return false;
    const px = parseFloat(m[2]);
    switch (m[1]) {
      case 'max-width': return o.width <= px;
      case 'min-width': return o.width >= px;
      case 'max-height': return o.height <= px;
      case 'min-height': return o.height >= px;
      case 'hover': return touch ? m[2] === 'none' : m[2] === 'hover';
      case 'pointer': return touch ? m[2] === 'coarse' : m[2] === 'fine';
      case 'orientation': return m[2] === (o.width > o.height ? 'landscape' : 'portrait');
      default: return false;
    }
  };
  window.matchMedia = ((q: string) => ({ matches: q.split(',').some((part) => part.split(' and ').every(one)), media: q, addEventListener() {}, removeEventListener() {} })) as never;
}

export async function fresh(): Promise<void> {
  cleanup();
  await store.startOver();
  setCatalog(catalog);
  setRun(null);
  window.scrollTo = (() => {}) as never;
  sessionStorage.clear();
}
/** Opens a session with these questions, as the app does. */
export async function session(lines: Line[], o: { look?: boolean; askSure?: boolean } = {}): Promise<void> {
  me.set({ since: 1, askSure: o.askSure ?? true });
  begin({ title: 'Warm-up', lines, look: o.look });
  render(<><Session /><Keypad /></>);
  await shown();
}
export const shown = async (): Promise<void> => { await waitFor(() => { if (!document.querySelector('.task, .session-end')) throw new Error('not there yet'); }); await pause(0); };
export const line = (item: string, seed: number, quick = false): Line => pick(item, { seed, quick });

/** A finger on a field: the pad comes up. */
export async function tap(el: HTMLElement): Promise<void> { el.focus(); fireEvent.focus(el); await pause(0); }
export async function pad(...keys: string[]): Promise<void> {
  const name: Record<string, string> = { '-': 'Change the sign', '.': 'Point', back: 'Delete the last digit', next: 'Next', hide: 'Hide', done: 'Done' };
  for (const k of keys) {
    const b = button(name[k] ?? k, document.querySelector('.pad') ?? document.body);
    if (!b || !b.closest('.pad')) throw new Error(`no ${k} on the pad`);
    fireEvent.click(b);
    await pause(0);
  }
}
export async function type(el: HTMLInputElement, v: string): Promise<void> { fireEvent.input(el, { target: { value: v } }); await pause(0); }
export async function press(el: Element | null | undefined): Promise<void> { if (!el) throw new Error('nothing to press'); fireEvent.click(el); await pause(5); }

/** The whole sheet of the built app, for asking what a rule comes to. */
