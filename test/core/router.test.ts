// @vitest-environment happy-dom
/** Going to a page starts at its top, and coming back to one finds it where it was. */
import { beforeEach, expect, it, vi } from 'vitest';

const at = (y: number): void => { Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true }); };
let r: typeof import('~/core/router');
beforeEach(async () => {
  vi.resetModules();
  history.replaceState(null, '', '#today');
  at(0);
  r = await import('~/core/router');
  r.startRouter();
});

it('reads a place from the address', () => {
  expect(r.placeOf('#skill-acct-link')).toEqual({ screen: 'skill', arg: 'acct-link' });
  expect(r.placeOf('#practice')).toEqual({ screen: 'practice' });
  expect(r.placeOf('#<b>')).toEqual({ screen: 'today' });
});
it('starts a new page at the top and remembers the old one', () => {
  r.go('practice');
  at(1200);
  r.go('skill', 'acct-link');
  expect(r.landing()).toBe(0);
  at(300);
  r.back('practice');
  expect(r.router.get()).toEqual({ screen: 'practice' });
  expect(r.landing()).toBe(1200);
});
it('starts at the top again when the tab is pressed, and only a way back goes down', () => {
  r.go('practice');
  at(1200);
  r.go('models');
  at(0);
  r.go('practice');
  expect(r.landing()).toBe(0);
});
it('knows the browser’s own way back', () => {
  r.go('practice');
  at(900);
  r.go('skill', 'dcf-wacc');
  at(40);
  history.replaceState(null, '', '#practice');
  dispatchEvent(new Event('hashchange'));
  expect(r.router.get()).toEqual({ screen: 'practice' });
  expect(r.landing()).toBe(900);
  expect(r.cameFrom()).toEqual({ screen: 'today' });
});
it('goes to the page it was given when there is nothing to come back to', () => {
  r.back('models');
  expect(r.router.get()).toEqual({ screen: 'models' });
  expect(r.landing()).toBe(0);
});
